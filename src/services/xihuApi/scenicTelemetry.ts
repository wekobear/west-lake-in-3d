import { XIHU_CENTER, localToScene, sceneToWgs84 } from './geoLayers.ts'
import type { ScenePoint, Wgs84 } from './geoLayers.ts'

export type Instant = Date | number
const DEG = Math.PI / 180, MINUTE = 60_000, DAY = 1440 * MINUTE, CST = 480 * MINUTE
const sin = (deg: number) => Math.sin(DEG * deg)
const cos = (deg: number) => Math.cos(DEG * deg)
const wrap = (deg: number) => (deg % 360 + 360) % 360
const degrees = (y: number, x: number) => Math.atan2(y,x) / DEG
const acos = (x: number) => Math.acos(Math.max(-1, Math.min(1, x))) / DEG

function ms(at: Instant) {
  const time = +at
  if (!Number.isFinite(time) || Math.abs(time) > 8.64e15) throw new RangeError('Invalid instant')
  return time
}

function midnight(time: number) { return Math.floor((time + CST) / DAY) * DAY - CST }

/** Fixed UTC+08:00 civil timeline, including minute 1440 at the right edge. */
export function xihuTime(date: string, minute = 0) {
  const utc = Date.parse(date + 'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(utc) ||
      new Date(utc).toISOString().slice(0,10) !== date || !(minute >= 0 && minute <= 1440))
    throw new RangeError('Expected YYYY-MM-DD and 0..1440 minutes')
  return utc - CST + minute * MINUTE
}

export interface SkyPosition {
  altitudeDeg: number
  azimuthDeg: number
  /** Unit vector toward the light in Three coordinates (east, up, south). */
  direction: ScenePoint
}

function horizontal(days: number, point: Wgs84, longitude: number, latitude: number,
                    tilt: number, distanceKm = Infinity): SkyPosition {
  const x = cos(latitude) * cos(longitude)
  const y = cos(latitude) * sin(longitude) * cos(tilt) - sin(latitude) * sin(tilt)
  const z = cos(latitude) * sin(longitude) * sin(tilt) + sin(latitude) * cos(tilt)
  const ra = degrees(y,x)
  const dec = degrees(z, Math.hypot(x,y))
  const h = wrap(280.46061837 + 360.98564736629 * days + point.lon - ra)
  const east = -cos(dec)*sin(h)
  const north = sin(dec)*cos(point.lat) - cos(dec)*cos(h)*sin(point.lat)
  // Topocentric lunar parallax, spherical Earth. Refraction belongs in rise/set thresholds only.
  const up = sin(dec)*sin(point.lat) + cos(dec)*cos(h)*cos(point.lat) - 6371 / distanceKm
  const length = Math.hypot(east, north, up)
  return {
    altitudeDeg: degrees(up, Math.hypot(north,east)), azimuthDeg: wrap(degrees(east,north)),
    direction: [east/length, up/length, -north/length],
  }
}

const daysSinceJ2000 = (at: Instant) => ms(at) / DAY - 10957.5

// NOAA/Meeus: equation of centre, apparent longitude and corrected obliquity of date.
export function solarPosition(at: Instant, point: Wgs84 = XIHU_CENTER): SkyPosition {
  const days = daysSinceJ2000(at), t = days / 36525
  const l = 280.46646 + t*(36000.76983 + .0003032*t)
  const m = 357.52911 + t*(35999.05029 - .0001537*t)
  const centre = sin(m)*(1.914602 - t*(.004817 + .000014*t)) +
    sin(2*m)*(.019993 - .000101*t) + .000289*sin(3*m)
  const omega = 125.04 - 1934.136*t
  const apparent = l + centre - .00569 - .00478*sin(omega)
  const tilt = 23.439291 - t*(.01300417 + t*(.000000164 - .000000504*t)) + .00256*cos(omega)
  return horizontal(days, point, apparent, 0, tilt)
}

// Leading periodic terms of the Meeus lunar series (D, M, M', F), adequate for scenic lighting.
export function lunarPosition(at: Instant, point: Wgs84 = XIHU_CENTER) {
  const days = daysSinceJ2000(at)
  const l = 218.31645 + 13.17639648*days
  const d = 297.85019 + 12.19074912*days
  const m = 357.52911 + .98560028*days
  const p = 134.96340 + 13.06499295*days
  const f = 93.27210 + 13.22935024*days
  const lon = l + 6.288774*sin(p) + 1.274027*sin(2*d-p) + .658314*sin(2*d) +
    .213618*sin(2*p) - .185116*sin(m) - .114332*sin(2*f) + .058793*sin(2*d-2*p) +
    .057066*sin(2*d-m-p) + .053322*sin(2*d+p) + .045758*sin(2*d-m) -
    .040923*sin(m-p) - .034720*sin(d) - .030383*sin(m+p) + .015327*sin(2*d-2*f)
  const lat = 5.128122*sin(f) + .280602*sin(p+f) + .277693*sin(p-f) + .173237*sin(2*d-f) +
    .055413*sin(2*d-p+f) + .046271*sin(2*d-p-f) + .032573*sin(2*d+f) + .017198*sin(2*p+f)
  const distanceKm = 385000.56 - 20905.36*cos(p) - 3699.11*cos(2*d-p) -
    2955.97*cos(2*d) - 569.93*cos(2*p) + 246.16*cos(2*p-2*d) - 204.59*cos(m-2*d)
  return {
    ...horizontal(days,point,lon,lat,23.439291 - .000000356*days,distanceKm),
    distanceKm,
    illuminatedFraction: (1 - cos(lat)*cos(lon - (280.46646 + .98564736*days + 1.915*sin(m)))) / 2,
  }
}

// R47 model anchors. Long Bridge is the viewing point, not the tower's location.
const leifeng = sceneToWgs84(localToScene([482.67,-1232.05,33]))
const pinghu = sceneToWgs84(localToScene([-14.1,866,1]))
const sudi = sceneToWgs84(localToScene([-126.74,-1335.25,3.4]))

function crossing(lo: number, hi: number, difference: (time: number) => number) {
  while (hi - lo > 500) {
    const mid = (lo+hi)/2
    if (difference(mid) < 0) lo = mid
    else hi = mid
  }
  return Math.round((lo+hi)/2)
}

function moonrise(start: number) {
  function limb(t: number) {
    const moon = lunarPosition(t,pinghu)
    return moon.altitudeDeg + 34/60 + Math.asin(1737.4/moon.distanceKm)/DEG
  }
  const step = 30*MINUTE
  let previous = limb(start)
  for (let t = start + step; t <= start + DAY; t += step) {
    const next = limb(t)
    if (previous <= 0 && next > 0) {
      const at = crossing(t-step,t,limb)
      return Object.freeze({at, azimuthDeg: lunarPosition(at,pinghu).azimuthDeg})
    }
    previous = next
  }
  return null // A lunar day is longer than a civil day.
}

function computeDay(start: number) {
  const noon = start + DAY/2
  // At West Lake's latitude both halves of the day always bracket these solar elevations.
  const am = (deg: number, site: Wgs84 = XIHU_CENTER) =>
    crossing(start,noon,t => solarPosition(t,site).altitudeDeg - deg)
  const pm = (deg: number, site: Wgs84 = XIHU_CENTER) =>
    crossing(noon,start+DAY,t => deg - solarPosition(t,site).altitudeDeg)
  const window = (start: number, end: number) => Object.freeze({start,end})
  return Object.freeze({
    midnight: start, sunrise: am(-.8333), sunset: pm(-.8333),
    morningGolden: window(am(-4),am(6)), eveningGolden: window(pm(6),pm(-4)),
    leifengSunset: window(pm(6,leifeng),pm(0,leifeng)),
    sudiMistWindow: window(am(-3,sudi),am(8,sudi)), pinghuMoonrise: moonrise(start),
  })
}

const calendar = new Map<number, ReturnType<typeof computeDay>>()
export function getLightWindows(at: Instant) {
  const start = midnight(ms(at))
  let day = calendar.get(start)
  if (!day) {
    day = computeDay(start)
    if (calendar.size >= 16) calendar.delete(calendar.keys().next().value!)
    calendar.set(start,day)
  }
  return day
}

export interface ScenicInput {
  /** Optional, externally measured. Timestamp is required to avoid replaying today's crowd at other times. */
  crowd?: { count: number; observedAt: number; provider: string }
  /** Optional EGM2008 gauge height. No lake level is inferred from lunar phase. */
  lakeLevel?: { heightM: number; observedAt: number; provider: string }
  weather?: { observedAt: number; humidityPct: number; windSpeedMs: number; visibilityM: number } | null
}

export function getScenicTelemetry(at: Instant, input: ScenicInput = {}) {
  const time = ms(at), day = getLightWindows(time)
  const sun = solarPosition(time), moon = lunarPosition(time,pinghu)
  const towerSun = solarPosition(time,leifeng)
  const { crowd, lakeLevel, weather } = input
  const fresh = (stamp: number, minutes: number) => time >= stamp && time - stamp <= minutes * MINUTE
  const observed = (item: {provider: string; observedAt: number}) =>
    typeof item.provider === 'string' && item.provider.trim().length > 0 &&
    Number.isFinite(item.observedAt) && fresh(item.observedAt,15)
  const inWindow = (w: {start: number; end: number}) => time >= w.start && time <= w.end
  const mist = inWindow(day.sudiMistWindow)
  const mistLikely = weather && fresh(weather.observedAt, 45)
    ? mist && weather.humidityPct >= 90 && weather.windSpeedMs <= 3 && weather.visibilityM < 5000
    : null
  const setting = inWindow(day.leifengSunset)
  const rising = day.pinghuMoonrise !== null && time >= day.pinghuMoonrise.at &&
    time - day.pinghuMoonrise.at < 45 * MINUTE && sun.altitudeDeg < 6
  return {
    time, sun, moon, day,
    // Incidence measured from the outward normal of a vertical, due-west facade.
    leifengIncidenceDeg: acos(-towerSun.direction[0]),
    sudiMistLikely: mistLikely,
    suggestedView: setting ? '长桥望雷峰塔' : rising ? '平湖秋月临湖平台' :
      mist ? '苏堤映波桥' : inWindow(day.eveningGolden) ? '长桥望雷峰塔' : null,
    // Squared cosine of lunar elongation. Alignment only, never a tide height prediction.
    tidalAlignment: (1 - 2*moon.illuminatedFraction)**2,
    crowd: crowd && Number.isSafeInteger(crowd.count) && crowd.count >= 0 && observed(crowd)
      ? {...crowd, source: 'observed' as const} : {source: 'unavailable' as const, count: null},
    lakeLevel: lakeLevel && Number.isFinite(lakeLevel.heightM) && observed(lakeLevel)
      ? {...lakeLevel, source: 'observed' as const} : {source: 'unavailable' as const, heightM: null},
  }
}
