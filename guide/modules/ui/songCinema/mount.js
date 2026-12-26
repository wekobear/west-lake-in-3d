/* Generated from src/ui/songCinema/mount.js by scripts/build_guide.mjs */
import { wrapTab } from './keyboard.js'
import { scenes } from './scenes.js'
import { icon } from './art.js'
import { template, ordinal, views, viewLabels } from './template.js'
import { bindSky } from './sky.js'
import { composeSongPostcard } from './postcard.js'

export { scenes, composeSongPostcard }
export { fetchHangzhouWeather } from './weather.js'

/** @typedef {import('./types').Scene} Scene */
/** @typedef {import('./types').SceneId} SceneId */
/** @typedef {import('./types').View} View */
/** @typedef {import('./types').SongCinemaUI} SongCinemaUI */
/** @type {WeakMap<HTMLElement, SongCinemaUI>} */
const mounts = new WeakMap()

/**
 * Overlay for a canvas wrapper. Camera poses, rendering and scene data stay with the host.
 * @param {HTMLElement} container
 * @param {import('./types').SongCinemaCallbacks} [callbacks]
 * @returns {SongCinemaUI}
 */
export function mountSongCinemaUI(container, callbacks = {}) {
  mounts.get(container)?.destroy()
  const originalPosition = container.style.position
  const positionParent = getComputedStyle(container).position === 'static'
  if (positionParent) container.style.position = 'relative'

  const element = document.createElement('div')
  element.dataset.songCinema = ''
  element.lang = 'zh-CN'
  element.style.visibility = 'hidden'
  const root = element.attachShadow({ mode: 'open' })
  root.innerHTML = template
  const css = document.createElement('link')
  css.rel = 'stylesheet'
  const sheet = new URL('./song.css', import.meta.url)
  const version = new URL(import.meta.url).searchParams.get('v')
  if (version) sheet.searchParams.set('v', version)
  css.href = sheet.href
  css.onload = () => element.style.removeProperty('visibility')
  root.prepend(css)
  container.append(element)

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const life = new AbortController()
  const { signal } = life
  /** @param {string} selector */
  const find = selector => /** @type {HTMLElement} */ (root.querySelector(selector))
  const chapters = callbacks.chapters ?? scenes
  const strip = find('.strip')
  const cards = Array.from(root.querySelectorAll('button.card'), el => /** @type {HTMLButtonElement} */ (el))
  const caption = find('.caption')
  const tour = find('#tour')
  const notice = find('.notice')
  const gap = Math.max(3000, callbacks.tourIntervalMs ?? 9000)
  const panels = [
    { trigger: find('#weather'), body: find('#sky') },
    { trigger: find('#open'), body: find('#scenery') },
    { trigger: find('#view'), body: find('#lenses') }
  ]
  const [sky, gallery, lenses] = panels
  /** @type {typeof panels[number] | undefined} */
  let opened
  let index = scenes.findIndex(s => s.id === callbacks.initial?.scene)
  let view = callbacks.initial?.view ?? 'aerial'
  let playing = false
  let showCaption = false
  let noticeTimer = 0, captionTimer = 0, tourTimer = 0, animation = 0
  /** @type {AbortController | undefined} */
  let motion

  /** @param {string} message */
  function notify(message) {
    clearTimeout(noticeTimer)
    notice.hidden = !!opened
    notice.textContent = message
    noticeTimer = window.setTimeout(() => { notice.textContent = '' }, 3400)
  }
  const { setWeather, setSky } = bindSky(find, callbacks, signal)

  function refreshCaption() {
    caption.hidden = !!opened || !showCaption
  }
  function dismissCaption() {
    showCaption = false
    clearTimeout(captionTimer)
    refreshCaption()
  }
  function renderView() {
    lenses.trigger.innerHTML = icon(view) + '<span>' + viewLabels[view] + '</span>' + icon('up')
    for (const key of views) find('[data-view=' + key + ']').setAttribute('aria-pressed', String(key === view))
  }
  function renderTour() {
    tour.setAttribute('aria-pressed', String(playing))
    tour.title = playing ? '暂停电影巡游' : '开始电影巡游'
    tour.setAttribute('aria-label', tour.title)
    find('.disc').innerHTML = icon(playing ? 'pause' : 'play')
    find('#play-label').innerHTML = playing ? '暂停<span>巡游</span>' : '<span>电影</span>巡游'
  }

  function cancelFlight() {
    cancelAnimationFrame(animation)
    motion?.abort()
    motion = undefined
  }
  /** @param {Scene} scene */
  function fly(scene) {
    cancelFlight()
    motion = new AbortController()
    /** @type {import('./types').Flight} */
    const flight = {
      source: playing ? 'tour' : 'manual',
      durationMs: reduced.matches ? 0 : 1600,
      view, signal: motion.signal
    }
    callbacks.onFlyTo?.(scene, flight)
    if (!callbacks.onFlightFrame || flight.signal.aborted) return
    const start = performance.now()
    function advance() {
      if (flight.signal.aborted) return
      const t = reduced.matches || !flight.durationMs ? 1 : Math.min(1, (performance.now() - start) / flight.durationMs)
      callbacks.onFlightFrame?.(scene, t * t * (3 - 2 * t), flight)
      if (t < 1 && !flight.signal.aborted) animation = requestAnimationFrame(advance)
    }
    advance()
  }

  function markCurrent() {
    cards.forEach((card, i) => {
      if (i === index) card.setAttribute('aria-current', 'true')
      else card.removeAttribute('aria-current')
    })
  }
  /** @param {number} next */
  function visit(next) {
    index = next
    const scene = chapters[index]
    markCurrent()
    find('#name').textContent = scene.name
    find('#number').textContent = ordinal(index) + ' / 10'
    find('#verse').textContent = scene.verse.join('　')
    find('#essence').textContent = playing ? scene.essence ?? '' : ''
    find('#narrator').textContent = scene.name + '，' + scene.verse.join('，')
    root.querySelectorAll('.dots i').forEach((dot, i) => dot.classList.toggle('here', i === index))
    clearTimeout(captionTimer)
    showCaption = true
    if (!playing) captionTimer = window.setTimeout(dismissCaption, 5200)
    refreshCaption()
    fly(scene)
  }
  function advanceTour() {
    clearTimeout(tourTimer)
    if (!playing || document.hidden || signal.aborted) return
    tourTimer = window.setTimeout(() => {
      if (index === scenes.length - 1) setTour(false)
      else { visit(index + 1); advanceTour() }
    }, gap)
  }
  document.addEventListener('visibilitychange', advanceTour, { signal })

  /** @param {boolean} enabled */
  function setTour(enabled) {
    if (signal.aborted || playing === enabled) return
    playing = enabled
    renderTour()
    callbacks.onTourChange?.(playing)
    if (playing) {
      closePanel()
      visit(index < 0 || index === scenes.length - 1 ? 0 : index)
    } else {
      cancelFlight()
      dismissCaption()
    }
    advanceTour()
  }
  /** @param {SceneId} id */
  function selectScene(id) {
    const next = scenes.findIndex(s => s.id === id)
    if (signal.aborted || next < 0) return
    setTour(false)
    closePanel()
    visit(next)
  }

  if (callbacks.onRead) {
    find('#read').hidden = false
    find('#read').onclick = () => {
      setTour(false)
      closePanel(true)
      callbacks.onRead?.()
    }
  }
  function closePanel(returnFocus = !!opened?.body.contains(root.activeElement)) {
    if (!opened) return
    const { trigger, body } = opened
    opened = undefined
    trigger.setAttribute('aria-expanded', 'false')
    body.hidden = true
    if (returnFocus) trigger.focus({ preventScroll: true })
    refreshCaption()
  }

  function pageEdges() {
    find('#prev').setAttribute('aria-disabled', String(strip.scrollLeft < 1))
    find('#next').setAttribute('aria-disabled', String(strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1))
  }
  strip.onscroll = pageEdges
  /** @param {number} direction */
  function turnPage(direction) {
    strip.scrollBy({ left: direction * (strip.clientWidth - 50), behavior: reduced.matches ? 'instant' : 'smooth' })
  }
  find('#prev').onclick = () => turnPage(-1)
  find('#next').onclick = () => turnPage(1)

  /** @param {number} n */
  function reveal(n) {
    const card = cards[n]
    const left = card.getBoundingClientRect().left - strip.getBoundingClientRect().left
    const pad = parseFloat(getComputedStyle(strip).paddingLeft)
    if (left < pad - 1 || left + card.offsetWidth > strip.clientWidth - pad + 1) {
      strip.scrollLeft += left - pad
    }
  }
  for (const panel of panels) {
    const { trigger, body } = panel
    trigger.onclick = () => {
      if (opened === panel) return closePanel(true)
      closePanel(false)
      notice.textContent = ''
      opened = panel
      trigger.setAttribute('aria-expanded', 'true')
      body.hidden = false
      refreshCaption()
      if (panel === gallery) {
        const n = Math.max(0, index)
        reveal(n)
        pageEdges()
        cards[n].focus({ preventScroll: true })
      } else if (panel === sky) {
        find('.settings').scrollTop = 0
        const initial = find('#refresh').hidden ? find('#time') : find('#refresh')
        initial.focus({ preventScroll: true })
      } else {
        find('[data-view=' + view + ']').focus({ preventScroll: true })
      }
    }
    const close = body.querySelector('button[data-close]')
    close?.addEventListener('click', () => closePanel(true))
  }
  cards.forEach((card, i) => {
    card.onclick = () => selectScene(scenes[i].id)
    card.onfocus = () => reveal(i)
    card.onkeydown = event => {
      const targets = { ArrowLeft: i-1, ArrowRight: i+1, Home: 0, End: cards.length-1 }
      if (!Object.hasOwn(targets, event.key)) return
      event.preventDefault()
      cards[targets[/** @type {keyof typeof targets} */ (event.key)]]?.focus({ preventScroll: true })
    }
  })
  for (const key of views) {
    find('[data-view=' + key + ']').onclick = () => {
      setTour(false)
      cancelFlight()
      view = key
      renderView()
      closePanel(true)
      callbacks.onViewChange?.(key)
    }
  }
  function home() {
    setTour(false)
    cancelFlight()
    dismissCaption()
    index = -1
    view = 'aerial'
    renderView()
    markCurrent()
    closePanel(true)
    callbacks.onHome?.()
  }
  if (callbacks.onHome) {
    find('#home').hidden = false
    find('#home').onclick = home
  }
  tour.onclick = () => { closePanel(false); setTour(!playing) }
  renderView()
  renderTour()
  markCurrent()

  // Tab stays in the drawer until dismissal. Pointer interactions outside it
  // still pass through to the canvas without stealing focus back.
  root.addEventListener('focusin', () => {
    const active = root.activeElement
    if (opened && active !== opened.trigger && !opened.body.contains(active)) closePanel(false)
  })
  function outside(/** @type {Event} */ event) {
    if (!event.composedPath().includes(element)) closePanel(false)
  }
  document.addEventListener('pointerdown', outside, { signal, capture: true })
  document.addEventListener('focusin', outside, { signal })
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || document.querySelector('dialog:modal')) return
    if (opened && event.key === 'Tab') return wrapTab(event, opened.body)
    if (event.key !== 'Escape') return
    if (opened) closePanel(true)
    else if (playing) setTour(false)
    else if (showCaption) dismissCaption()
    else return
    event.preventDefault()
    event.stopImmediatePropagation()
  }, { signal, capture: true })
  for (const type of ['pointerdown','pointerup','pointermove','pointercancel','click','dblclick','wheel','keydown','keyup','touchstart','touchmove','touchend','touchcancel']) {
    element.addEventListener(type, e => e.stopPropagation(), { passive: true })
  }

  async function exportPostcard() {
    if (signal.aborted) throw new Error('导览已卸载')
    const options = { scene: chapters[index], coordinates: callbacks.getCoordinates?.() }
    const frame = callbacks.captureFrame ? callbacks.captureFrame() : container.querySelector('canvas')
    if (!frame) throw new Error('未找到画布')
    return composeSongPostcard('then' in frame ? await frame : frame, options)
  }
  const save = find('#save')
  const pending = new Map()
  save.onclick = async () => {
    if (save.hasAttribute('aria-busy')) return
    closePanel(false)
    save.setAttribute('aria-busy', 'true')
    const name = scenes[index]?.name ?? '湖山全景'
    try {
      const blob = await exportPostcard()
      if (signal.aborted) return
      const download = document.createElement('a')
      const url = URL.createObjectURL(blob)
      download.href = url
      download.download = '西湖入画-' + name + '.png'
      download.click()
      pending.set(url, window.setTimeout(() => {
        URL.revokeObjectURL(url)
        pending.delete(url)
      }, 30000))
      notify('明信片已生成 · 1920 × 1080')
    } catch {
      if (!signal.aborted) notify('未能读取画布，请待画面加载后重试')
    } finally {
      save.removeAttribute('aria-busy')
    }
  }

  function destroy() {
    if (signal.aborted) return
    setTour(false)
    cancelFlight()
    life.abort()
    clearTimeout(noticeTimer)
    clearTimeout(captionTimer)
    for (const [url, timer] of pending) {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
    }
    element.remove()
    if (positionParent && container.style.position === 'relative') container.style.position = originalPosition
    mounts.delete(container)
  }
  const ui = { element, destroy, home, setTour, selectScene, setWeather, setSky, exportPostcard }
  mounts.set(container, ui)
  return ui
}
