/* Generated from src/ui/songCinema/sky.js by scripts/build_guide.mjs */
import { fetchHangzhouWeather, hangzhouMinute, hhmm, isFresh, normalizeWeather, preset, toMinute } from './weather.js'
import { layers, seasons } from './template.js'
import { icon } from './art.js'

/**
 * @param {(selector:string) => HTMLElement} find
 * @param {import('./types').SongCinemaCallbacks} hooks
 * @param {AbortSignal} signal
 */
export function bindSky(find, hooks, signal) {
  const range = /** @type {HTMLInputElement} */ (find('#time'))
  const orb = find('#orb')
  const refresh = find('#refresh')
  const provider = hooks.getWeather ?? fetchHangzhouWeather
  const init = hooks.initial
  /** @type {import('./types').Weather | null} */
  let current = null
  let fallback = { ...preset }
  let following = false
  /** @type {AbortController | undefined} */
  let request
  let expiry = 0
  let timeout = 0
  let rise = 0, set = 0
  const x = (/** @type {number} */ t) => 12 + 276 * t
  const y = (/** @type {number} */ t) => 56 - 184 * t * (1 - t)

  function renderTime() {
    const value = range.valueAsNumber, t = value / 1439
    orb.style.left = x(t) / 3 + '%'
    orb.style.top = y(t) / .7 + '%'
    orb.classList.toggle('night', value < rise || value >= set)
    range.setAttribute('aria-valuetext', hhmm(value))
    find('#readout').textContent = hhmm(value)
  }
  range.value = String(init?.minutes ?? hangzhouMinute())
  range.oninput = () => {
    renderTime()
    hooks.onTimeChange?.(range.valueAsNumber)
  }

  function renderReport() {
    const w = current ?? fallback
    const shown = current && following ? current : fallback
    const live = !current ? '节气预设' : current.cached ? '气象缓存' : '实时气象'
    const source = following && current ? live : '节气预设'
    const name = '杭州 · ' + w.condition
    const glyph = /雨/.test(shown.condition) ? 'rain' : /雪/.test(shown.condition) ? 'snow' :
      /晴|夕照/.test(shown.condition) ? 'sun' : 'cloud'
    find('.symbol').innerHTML = icon(glyph)
    find('#temp').textContent = current && following ? Math.round(w.temperature) + '°' : ''
    find('#condition').textContent = following && current ? name : fallback.condition
    find('#freshness').textContent = source
    find('#weather').setAttribute('aria-label', `杭州西湖天气与图层，${source}，${following && current ? name : fallback.condition}，日出 ${fallback.sunrise}，日落 ${fallback.sunset}`)
    find('#dawn').textContent = '日出 ' + shown.sunrise
    find('#dusk').textContent = '日落 ' + shown.sunset
    find('.sun-times').replaceChildren(find('#dawn').textContent, document.createElement('br'), find('#dusk').textContent)
    find('#local').textContent = current ? `杭州西湖 · ${w.condition} ${w.temperature}°C` : '杭州西湖 · ' + fallback.condition
    find('#source').textContent = current ?
      `${live} · ${current.source} · ${hhmm(hangzhouMinute(current.observedAt))}` : '节气预设 · 天文推算'
    rise = toMinute(shown.sunrise)
    set = toMinute(shown.sunset)
    // Exact subcurve of the full-day quadratic, clipped to today's daylight hours.
    const a = rise / 1439, b = set / 1439
    const midY = y(a) + (b - a) * 92 * (2 * a - 1)
    find('#day').setAttribute('d', `M${x(a)} ${y(a)}Q${x((a+b)/2)} ${midY} ${x(b)} ${y(b)}`)
    renderTime()
  }

  function cancelRequest() {
    request?.abort()
    request = undefined
    clearTimeout(timeout)
    refresh.removeAttribute('aria-busy')
    refresh.textContent = '更新天气'
  }
  /** @param {import('./types').WeatherInput} input */
  function setWeather(input) {
    if (signal.aborted) return
    const weather = normalizeWeather(input)
    cancelRequest()
    clearTimeout(expiry)
    current = weather && isFresh(weather) ? { ...weather } : null
    following = !!current
    if (current) {
      const midnight = (Math.floor((Date.now() + 28800000) / 86400000) + 1) * 86400000 - 28800000
      expiry = window.setTimeout(() => setWeather(null),
        Math.min(midnight, current.observedAt + 90 * 60000) - Date.now())
    }
    renderReport()
    hooks.onWeatherChange?.(current)
  }
  signal.addEventListener('abort', () => { cancelRequest(); clearTimeout(expiry) })
  refresh.hidden = !provider
  refresh.onclick = async () => {
    if (!provider || request) return
    const attempt = request = new AbortController()
    const fail = () => {
      setWeather(null)
      find('#source').textContent = '暂未取得天气 · 节气预设'
    }
    refresh.textContent = '更新中…'
    refresh.setAttribute('aria-busy', 'true')
    timeout = window.setTimeout(fail, 3500)
    try {
      const result = normalizeWeather(await provider(attempt.signal))
      if (attempt.signal.aborted) return
      if (!isFresh(result)) return fail()
      setWeather(result)
    } catch {
      if (!attempt.signal.aborted) fail()
    }
  }
  if (hooks.weather) setWeather(hooks.weather)
  else renderReport()

  function choose(/** @type {import('./types').Atmosphere | undefined} */ value) {
    for (const key of seasons) find('[data-season=' + key + ']').setAttribute('aria-pressed', String(key === value))
  }
  choose(init?.atmosphere)
  for (const key of seasons) {
    find('[data-season=' + key + ']').onclick = () => {
      choose(key)
      hooks.onAtmosphereChange?.(key)
    }
  }
  for (const key of layers) {
    const button = find('[data-layer=' + key + ']')
    button.setAttribute('aria-checked', String(init?.layers?.[key] ?? true))
    button.onclick = () => {
      const enabled = button.getAttribute('aria-checked') !== 'true'
      button.setAttribute('aria-checked', String(enabled))
      hooks.onLayerChange?.(key, enabled)
    }
  }
  /** @type {import('./types').SongCinemaUI['setSky']} */
  function setSky(key, minute, sunrise, sunset, follow = false) {
    following = follow
    fallback = {...preset, sunrise, sunset, condition: {
      rain:'烟雨苏堤', lotus:'晴湖荷风', sunset:'雷峰夕照', snow:'断桥残雪'
    }[key]}
    range.value = String(minute)
    choose(follow ? undefined : key)
    renderReport()
  }
  return { setWeather, setSky }
}
