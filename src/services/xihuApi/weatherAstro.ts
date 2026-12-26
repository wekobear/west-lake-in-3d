import { XIHU_CENTER } from './geoLayers.ts'
import { getLightWindows, solarPosition } from './scenicTelemetry.ts'
import type { Instant, SkyPosition } from './scenicTelemetry.ts'

const query = new URLSearchParams({
  latitude: String(XIHU_CENTER.lat), longitude: String(XIHU_CENTER.lon),
  current: 'temperature_2m,weather_code,wind_speed_10m,cloud_cover,visibility,relative_humidity_2m,precipitation',
  daily: 'sunrise,sunset', timezone: 'Asia/Shanghai', forecast_days: '1',
  wind_speed_unit: 'ms', timeformat: 'unixtime',
})
export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast?' + query
export const WEATHER_TIMEOUT_MS = 3500
const CACHE_KEY = 'xihu:open-meteo:30.2431,120.1489:v1'
const MINUTE = 60_000, TTL = 10*MINUTE, MAX_AGE = 180*MINUTE

export interface WeatherSnapshot {
  observedAt: number
  fetchedAt: number
  temperatureC: number
  weatherCode: number
  windSpeedMs: number
  cloudCoverPct: number
  visibilityM: number
  humidityPct: number
  precipitationMm: number
  sunrise: number
  sunset: number
}
type Failure = 'timeout' | 'network' | 'invalid-response' | 'stale-response' | `http-${number}`
type WeatherResult =
  | { source: 'live'; weather: WeatherSnapshot; reason?: never }
  | { source: 'cached'; weather: WeatherSnapshot; reason?: Failure }
  | { source: 'offline-fallback'; weather: null; reason: Failure }

export type AtmosphereDriveState = WeatherResult & {
  at: number
  sun: SkyPosition
  sunrise: number
  sunset: number
  daylightSource: 'open-meteo' | 'calculated'
  preset: 'dawn' | 'noon' | 'late' | 'dusk'
  isNight: boolean
  directLight: number
  windFactor: number
  cloudFactor: number
  precipitation: number
  fogDensity: number
}

const unit = (value: number) => Math.max(0,Math.min(1,value))

/** Recompute lighting on every read, including cache hits. Weatherless defaults are visual controls only. */
export function driveAtmosphere(at: Instant, result: WeatherResult): AtmosphereDriveState {
  const sun = solarPosition(at), day = getLightWindows(at), w = result.weather
  const morning = sun.direction[0] >= 0
  const preset = sun.altitudeDeg <= 10 ? (morning ? 'dawn' : 'dusk') :
    !morning && sun.altitudeDeg <= 25 ? 'late' : 'noon'
  const fogCode = w && (w.weatherCode === 45 || w.weatherCode === 48)
  const clouds = w ? w.cloudCoverPct/100 : 0
  const sameDay = w && w.sunrise >= day.midnight && w.sunset < day.midnight + 86400000
  return {
    ...result, at: +at, sun, preset, isNight: sun.altitudeDeg < -.8333,
    sunrise: sameDay ? w.sunrise : day.sunrise, sunset: sameDay ? w.sunset : day.sunset,
    daylightSource: sameDay ? 'open-meteo' : 'calculated',
    cloudFactor: clouds, windFactor: w ? unit(w.windSpeedMs/12) : 0,
    precipitation: w ? unit(w.precipitationMm/2) : 0,
    fogDensity: w ? Math.max(fogCode ? .65 : 0,unit(1-w.visibilityM/10000) * (.5+w.humidityPct/200)) : 0,
    directLight: unit(sun.direction[1]*5)*(1-.85*clouds),
  }
}

const inRange = (n: unknown, low: number, high: number): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= low && n <= high
const codes = new Set([0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99])

function isValid(w: WeatherSnapshot, now: number) {
  if (!w || !inRange(w.fetchedAt,now-MAX_AGE,now) ||
      !inRange(w.observedAt,w.fetchedAt-45*MINUTE,w.fetchedAt+5*MINUTE) ||
      !inRange(w.temperatureC,-100,70) || !codes.has(w.weatherCode) ||
      !inRange(w.windSpeedMs,0,150) || !inRange(w.visibilityM,0,1_000_000) ||
      !inRange(w.humidityPct,0,100) || !inRange(w.cloudCoverPct,0,100) ||
      !inRange(w.precipitationMm,0,500)) return false
  const day = getLightWindows(now)
  return w.fetchedAt >= day.midnight && w.observedAt >= day.midnight &&
    inRange(w.sunrise,day.sunrise-30*MINUTE,day.sunrise+30*MINUTE) &&
    inRange(w.sunset,day.sunset-30*MINUTE,day.sunset+30*MINUTE)
}

function parseWeather(payload: unknown, now: number): WeatherResult {
  const invalid = (reason: Failure): WeatherResult => ({source: 'offline-fallback',reason,weather:null})
  const doc = payload as {
    current?: Record<string, number>
    daily?: {sunrise?: number[]; sunset?: number[]}
    utc_offset_seconds?: number
  }
  const c = doc?.current, daily = doc?.daily
  if (!c || doc.utc_offset_seconds !== 28800 || !Array.isArray(daily?.sunrise) ||
      !Array.isArray(daily?.sunset) || !Number.isFinite(c.time) ||
      !Number.isFinite(daily.sunrise[0]) || !Number.isFinite(daily.sunset[0]))
    return invalid('invalid-response')
  const w: WeatherSnapshot = {
    fetchedAt: now, observedAt: c.time*1000, temperatureC: c.temperature_2m,
    weatherCode: c.weather_code, windSpeedMs: c.wind_speed_10m, cloudCoverPct: c.cloud_cover,
    visibilityM: c.visibility, humidityPct: c.relative_humidity_2m, precipitationMm: c.precipitation,
    sunrise: daily.sunrise[0]*1000, sunset: daily.sunset[0]*1000,
  }
  if (Math.abs(now-w.observedAt) > 45*MINUTE) return invalid('stale-response')
  if (!isValid(w,now)) return invalid('invalid-response')
  return {source:'live',weather:Object.freeze(w)}
}

export interface WeatherClientOptions {
  fetcher?: (url: string, init: RequestInit) => Promise<Pick<Response,'ok'|'status'|'json'>>
  storage?: Pick<Storage,'getItem'|'setItem'> | null
  now?: () => number
}

function localCache() {
  try { return globalThis.localStorage }
  catch { return undefined } // sandboxed iframe / storage disabled
}

/** Hard deadline also covers response.json() and transports which ignore AbortSignal. */
async function request(fetcher: WeatherClientOptions['fetcher'], now: () => number): Promise<WeatherResult> {
  const failure = (reason: Failure): WeatherResult => ({source:'offline-fallback', reason, weather:null})
  if (!fetcher) return failure('network')
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<WeatherResult>(resolve => {
    timer = setTimeout(() => {
      resolve(failure('timeout'))
      controller.abort()
    }, WEATHER_TIMEOUT_MS)
  })
  const load = async (): Promise<WeatherResult> => {
    const response = await fetcher(OPEN_METEO_URL, {signal:controller.signal, cache:'no-store'})
    if (!response.ok) return failure(`http-${response.status}`)
    try { return parseWeather(await response.json(), now()) }
    catch { return failure('invalid-response') }
  }
  try { return await Promise.race([load(),timeout]) }
  catch { return failure('network') }
  finally { clearTimeout(timer) }
}

/** One in-flight refresh per client. Browser storage and the network may independently be unavailable. */
export function createWeatherClient(options: WeatherClientOptions = {}) {
  const clock = options.now ?? Date.now
  let memory: WeatherSnapshot | undefined
  let pending: Promise<AtmosphereDriveState> | undefined
  let retryAfter = 0, lastFailure: Failure = 'network'
  async function read(): Promise<AtmosphereDriveState> {
    const start = clock()
    const storage = options.storage === undefined ? localCache() : options.storage
    if (!memory || start - memory.fetchedAt >= TTL) {
      try {
        const raw = storage?.getItem(CACHE_KEY)
        const saved = raw && JSON.parse(raw)
        if (saved && isValid(saved,start) && (!memory || saved.fetchedAt > memory.fetchedAt))
          memory = Object.freeze(saved)
      } catch { /* corrupt JSON or denied storage */ }
    }
    if (memory && !isValid(memory,start)) memory = undefined
    if (memory && start-memory.fetchedAt < TTL)
      return driveAtmosphere(start,{source:'cached', weather:memory})
    if (start >= retryAfter) {
      const result = await request(options.fetcher ?? globalThis.fetch?.bind(globalThis),clock)
      if (result.source === 'live') {
        memory = result.weather
        try { storage?.setItem(CACHE_KEY,JSON.stringify(memory)) } catch { /* private mode / quota */ }
        return driveAtmosphere(clock(),result)
      }
      lastFailure = result.reason ?? 'network'
      retryAfter = clock() + (lastFailure === 'http-429' ? 15*MINUTE : MINUTE)
    }
    const time = clock()
    return driveAtmosphere(time, memory && isValid(memory,time)
      ? {source:'cached', weather:memory, reason:lastFailure}
      : {source:'offline-fallback', weather:null, reason:lastFailure})
  }
  return function getWeather(): Promise<AtmosphereDriveState> {
    if (!pending) pending = read().finally(() => { pending = undefined })
    return pending
  }
}

export const getWeatherAstro = createWeatherClient()
