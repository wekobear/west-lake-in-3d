/* Generated from src/ui/songCinema/template.js by scripts/build_guide.mjs */
import { icon, vignette } from './art.js'
import { scenes } from './scenes.js'

export const views = /** @type {const} */ (['aerial', 'boat', 'walk'])
export const viewLabels = { aerial: '全景鸟瞰', boat: '画舫游船', walk: '步行漫游' }
export const seasons = /** @type {const} */ (['rain', 'lotus', 'sunset', 'snow'])
export const layers = /** @type {const} */ (['landmarks', 'buildings', 'routes', 'particles', 'depth'])
const seasonNames = ['烟雨', '晴荷', '夕照', '残雪']
const layerNames = ['精模地标', '城市建筑群', '游船与环湖绿道', '气象粒子', '宋画氛围润色']

/** @param {number} i */
export const ordinal = i => String(i + 1).padStart(2, '0')

const weather = `
  <section class="sheet paper" id="sky" aria-label="天时与图层" hidden>
    <header><h2>天时与图层</h2>
      <button data-close aria-label="关闭天时与图层">${icon('close')}</button>
    </header>
    <div class="settings">
      <div class="report">
        <div><strong id="local"></strong><small id="source" role="status"></small></div>
        <button id="refresh">更新天气</button>
      </div>
      <div class="sunlight"><span id="dawn"></span><span id="dusk"></span></div>
      <div class="row"><label for="time">画中时刻</label>
        <span id="readout"></span>
      </div>
      <div class="clock">
        <svg viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true">
          <path d="M12 56Q150 -36 288 56" fill="none" stroke="#456964" stroke-dasharray="2 4"/>
          <path id="day" fill="none" stroke="#ac752e" stroke-width="2"/>
          <path d="M12 60v5M81 60v5M150 60v5M219 60v5M288 60v5" stroke="#828c80"/>
        </svg>
        <i id="orb"></i>
        <input id="time" type="range" min="0" max="1439" step="1" dir="ltr">
      </div>
      <div class="hours" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <h3>四时气韵</h3>
      <div class="seasons" role="group" aria-label="四时气韵">
        ${seasons.map((key,i) => `<button data-season="${key}">${icon(key)}${seasonNames[i]}</button>`).join('')}
      </div>
      <h3>画面图层</h3>
      ${layers.map((key,i) => `<button data-layer="${key}" role="switch">${layerNames[i]}<i></i></button>`).join('')}
    </div>
  </section>`

const gallery = `
  <section id="scenery" class="sheet paper" aria-label="西湖十景画卷" hidden>
    <header>
      <h2>西湖十景</h2><span class="count" aria-hidden="true">拾景成卷</span>
      <button id="prev" aria-label="向前翻卷">${icon('left')}</button>
      <button id="next" aria-label="向后翻卷">${icon('right')}</button>
      <button data-close aria-label="收起西湖十景">${icon('close')}</button>
    </header>
    <button id="read" hidden>诗文 · 机位 · 游线</button>
    <div class="strip" tabindex="-1">
      ${scenes.map((scene,i) => `<button class="card" data-scene="${scene.id}" aria-label="${scene.name}">
        ${vignette(scene.id)}<span><small>${ordinal(i)}</small>${scene.name}</span></button>`).join('')}
    </div>
  </section>`

export const template = `
  <div class="mark paper" role="img" aria-label="西湖入画">
    <svg width="34" height="19" viewBox="0 0 38 21" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="25" cy="6" r="4.5" fill="#ba5236" stroke="none"/>
      <path d="M1 15L14 5L25 15M18 15L28 9L37 15M5 17H33M13 20H25"/>
    </svg>
    <strong>西湖入画</strong><span aria-hidden="true">西湖<br>入画</span>
  </div>
  <div class="top">
    <button id="weather" aria-expanded="false" aria-controls="sky" class="jade">
      <span class="symbol"></span><span id="temp"></span>
      <span class="summary"><b id="condition"></b><small id="freshness"></small></span>
      <span class="summary sun-times"></span>${icon('down')}
    </button>
    <button id="save" class="paper" aria-label="导出宋画明信片" title="导出宋画明信片 · 1920 × 1080">
      ${icon('camera')}<span>明信片</span>
    </button>
  </div>
  ${weather}
  <div class="caption jade" hidden>
    <div><span id="number"></span><strong id="name"></strong><span class="dots" aria-hidden="true">${scenes.map(() => '<i></i>').join('')}</span></div>
    <p id="verse"></p><p id="essence"></p>
  </div>
  ${gallery}
  <nav class="dock jade" aria-label="观景导演台">
    <button id="open" aria-controls="scenery" aria-expanded="false">${icon('scroll')}<span>西湖十景</span>${icon('up')}</button>
    <button id="tour" aria-label="电影巡游" aria-pressed="false">
      <span class="disc"></span><span id="play-label"></span>
    </button>
    <button id="view" aria-controls="lenses" aria-expanded="false"></button>
    <section class="sheet paper" id="lenses" aria-label="选择视角" hidden>
      ${views.map(key => `<button data-view="${key}">${icon(key)}${viewLabels[key]}${icon('tick')}</button>`).join('')}
      <button id="home" hidden>回到开卷</button>
    </section>
  </nav>
  <div class="notice jade" role="status" aria-live="polite" aria-atomic="true"></div>
  <div class="sr" aria-live="polite" aria-atomic="true" id="narrator"></div>`
