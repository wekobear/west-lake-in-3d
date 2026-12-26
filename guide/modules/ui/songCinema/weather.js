/* Generated from src/ui/songCinema/weather.js by scripts/build_guide.mjs */
// The guide's WGS84 origin. No geolocation or user-supplied location is required.
export const westLake = { latitude: 30.245, longitude: 120.14 }
export const preset = { temperature: 18, condition: '晴', sunrise: '06:12', sunset: '18:08' }

/** @param {number} minute */
export function hhmm(minute) {
  return [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, '0')).join(':')
}

/** @param {number} [ms] */
export function hangzhouMinute(ms = Date.now()) {
  return (Math.floor(ms / 60000) + 480) % 1440
}

/** @param {string} value */
export function toMinute(value) {
  const [h, m] = value.split(':')
  return Number(h) * 60 + Number(m)
}

/** @param {import('./types').Weather | null} w */
export function isFresh(w) {
  const localDay = (/** @type {number} */ ms) => Math.floor((ms + 28800000) / 86400000)
  const clock = /^([01]\d|2[0-3]):[0-5]\d$/
  const now = Date.now()
  return !!w && Number.isFinite(w.temperature) && w.temperature > -80 && w.temperature < 70 &&
    typeof w.condition === 'string' && !!w.condition.trim() &&
    typeof w.source === 'string' && !!w.source.trim() &&
    Number.isFinite(w.observedAt) && localDay(w.observedAt) === localDay(now) &&
    now - w.observedAt < 90 * 60000 && now - w.observedAt >= -5 * 60000 &&
    clock.test(w.sunrise) && clock.test(w.sunset) && w.sunrise < w.sunset
}

/** @param {number} code */
function condition(code) {
  if (code === 0) return '晴'
  if (code === 1 || code === 2) return '多云'
  if (code === 3) return '阴'
  if (code === 45 || code === 48) return '雾'
  if ([51, 53, 55].includes(code)) return '毛毛雨'
  if ([56, 57, 66, 67].includes(code)) return '冻雨'
  if ([61, 63, 65].includes(code)) return '雨'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '雪'
  if ([80, 81, 82].includes(code)) return '阵雨'
  if ([95, 96, 99].includes(code)) return '雷雨'
  throw new Error('无法识别天气代码')
}

/** @param {import('./types').WeatherInput} input
 * @returns {import('./types').Weather | null}
 */
export function normalizeWeather(input) {
  if (!input || !('weather' in input)) return input
  const { source, weather } = input
  if (!weather || source === 'offline-fallback') return null
  const { temperatureC, weatherCode, observedAt, sunrise, sunset } = weather
  const day = (/** @type {number} */ ms) => Math.floor((ms + 28800000) / 86400000)
  if (day(observedAt) !== day(sunrise) || day(observedAt) !== day(sunset)) return null
  try {
    return {
      temperature: temperatureC, condition: condition(weatherCode), observedAt,
      sunrise: hhmm(hangzhouMinute(sunrise)), sunset: hhmm(hangzhouMinute(sunset)),
      source: 'Open-Meteo', cached: source === 'cached'
    }
  } catch {
    return null
  }
}

/** Open-Meteo current model values, not a station measurement.
 * @param {AbortSignal} [signal]
 * @returns {Promise<import('./types').Weather>}
 */
export async function fetchHangzhouWeather(signal) {
  const query = new URLSearchParams({
    latitude: String(westLake.latitude), longitude: String(westLake.longitude),
    current: 'temperature_2m,weather_code', daily: 'sunrise,sunset',
    timezone: 'Asia/Shanghai', timeformat: 'unixtime', forecast_days: '1'
  })
  const response = await fetch('https://api.open-meteo.com/v1/forecast?' + query,
    { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error('气象服务暂不可用')
  const { current, daily } = await response.json()
  const [time, rise, set] = [current.time, daily.sunrise[0], daily.sunset[0]]
  if (![time, rise, set].every(Number.isFinite) || rise <= 0 || set <= rise) {
    throw new Error('缺少日照数据')
  }
  const weather = normalizeWeather({
    source: 'live',
    weather: {
      temperatureC: current.temperature_2m, weatherCode: current.weather_code,
      observedAt: time * 1000, sunrise: rise * 1000, sunset: set * 1000
    }
  })
  if (!weather || !isFresh(weather)) throw new Error('气象资料已过期')
  return weather
}
