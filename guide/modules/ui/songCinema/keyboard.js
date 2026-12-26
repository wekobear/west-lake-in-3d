/* Generated from src/ui/songCinema/keyboard.js by scripts/build_guide.mjs */
// Let the browser navigate inside a panel (including scrollable articles and
// media controls). Only take over at its boundaries. Results may change on
// every keystroke, so never cache the first or last tab stop.
/**
 * @param {KeyboardEvent} event
 * @param {HTMLElement} panel
 */
export function wrapTab(event, panel) {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
  const controls = [...panel.querySelectorAll('button,select,input,textarea,a[href],video[controls],[tabindex]')]
    .filter(el => el instanceof HTMLElement && el.tabIndex >= 0 &&
      !el.matches(':disabled, [inert] *') && el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
  const first = controls[0], last = controls.at(-1)
  const active = event.composedPath()[0]
  if (first && active instanceof Node && panel.contains(active) && active !== panel &&
      active !== (event.shiftKey ? first : last)) return
  event.preventDefault()
  const next = event.shiftKey ? last : first
  if (next instanceof HTMLElement) next.focus()
}
