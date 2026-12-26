import {createWeatherClient, getWeatherAstro, getLightWindows, xihuTime} from '../modules/services/xihuApi/index.js'
import {hangzhouMinute, hhmm} from '../modules/ui/songCinema/weather.js'

// local.py returns a status envelope, including for upstream rate limits.
// On a plain static host the same service runs directly in the browser.
const local = createWeatherClient({fetcher: async (url, init) => {
  const reply = await fetch('./weather.json',init)
  const {status, data} = await reply.json()
  if (!status) throw Error('气象服务不可用')
  return {ok:status === 200, status, json:async()=>data}
}})
export const readWeather = () => window.__guide.localWeather ? local() : getWeatherAstro()
export const presets = {rain:'spring-mist', lotus:'summer-lotus', sunset:'sunset-leifeng', snow:'winter-snow'}
const solarTerms = {rain:'04-05', lotus:'06-21', sunset:'10-08', snow:'01-20'}
export function lightFor(key, minute, live) {
  const today = new Date(Date.now()+28800000).toISOString().slice(0,10)
  const date = live ? today : today.slice(0,5)+solarTerms[key]
  const {sunrise, sunset} = live || getLightWindows(xihuTime(date))
  minute ??= live ? hangzhouMinute() : {rain:426,lotus:612,sunset:hangzhouMinute(sunset)-30,snow:576}[key]
  return {minute, at:xihuTime(date,minute), rise:hhmm(hangzhouMinute(sunrise)), set:hhmm(hangzhouMinute(sunset))}
}
