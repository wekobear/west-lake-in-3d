/* Generated from src/ui/songCinema/art.js by scripts/build_guide.mjs */
// Small pen drawings share the same 24-unit grid.
const marks = {
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16.2 13a4.2 4.2 0 1 1-8.4 0 4.2 4.2 0 1 1 8.4 0 M18 10h.5',
  scroll: 'M4 3h1v18H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M20 3h-1v18h1a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2 M5 5h14M5 19h14M5 15l5-5 4 4 2-2 3 3M14 8h1',
  play: 'M8 5.5v13l10-6.5z', pause: 'M8 6h2v12H8z M14 6h2v12h-2z',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7', close: 'M5 5l14 14M19 5L5 19',
  aerial: 'M2 17l7-11 5 8 3-5 5 8H2z M6.6 10l2.5 1.2 2.2-1.4M15 5a2 2 0 1 1 4 0 2 2 0 1 1-4 0M5 20h12',
  boat: 'M2 14q10 3 20 0l-4 5H6z M5 15v-5h13v5M3 10l4-4h8l5 4z M9 10v5m5-5v5M2 21h20',
  walk: 'M14 4a1.7 1.7 0 1 1-3.4 0A1.7 1.7 0 1 1 14 4M5 12l2-4 5-1 4 5h4M12 7l-2 7 5 2 2 5M10 14l-1 4-4 3',
  rain: 'M4 7h14M2 11h12M9 15l-2 4M14 15l-2 4M19 15l-2 4M16 11h3a3 3 0 1 0-3-3',
  lotus: 'M12 18Q3 18 2 9q9 1 10 9q9 0 10-9q-9 1-10 9z M8 11q0-5 4-9 4 4 4 9 M5 21h14',
  sunset: 'M2 15h20M6 15a6 6 0 1 1 12 0M5 18h14M8 21h8M12 3v2M4 7l2 2M20 7l-2 2',
  snow: 'M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 2.5L15 4M9 20l3-2.5 3 2.5M3 11l4-1.8L6 5M18 19l-1-4.2 4-1.8M3 13l4 1.8L6 19M18 5l-1 4.2 4 1.8',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  cloud: 'M6 18a4 4 0 0 1-.1-8A6.3 6.3 0 0 1 18 11a3.5 3.5 0 1 1 0 7z',
  tick: 'M4 12l5 5L20 6'
}

/** @param {keyof typeof marks} name */
export function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none"
    stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">
    <path d="${marks[name]}"${name === 'play' || name === 'pause' ? ' fill="currentColor"' : ''}/></svg>`
}

// Hand-drawn motifs on translucent mineral washes. Each is a vignette, not a map.
const willow = '<path d="M0 0H60Q30 7 19 24L7 65H0M18 16Q37 9 80 13Q49 3 18 16"/><path fill="none" stroke="currentColor" d="M32 9q1 16-5 32M38 8q6 14-4 27M47 9q5 7-1 19M54 10q7 10 0 25M65 12q3 7-2 11"/>'
const pavilion = '<path d="M0 0Q15 0 25-11L27-16L29-11Q39 0 54 0L45 4H9ZM10 4h34v3H10zM13 6h3v17h-3zM23 6h8v17h-8zM38 6h3v17h-3zM5 23h44l5 4H0Z"/>'
const tower = '<path d="M-7 0L-5-5V-12L-2-15V-18H-6L0-25L6-18H2V-15L5-12V-5L7 0Z"/><circle cy="-8" r="2.4" fill="#fff7d2"/>'
const motifs = {
  duan: '<path fill-rule="evenodd" d="M0 60Q58 58 83 42Q113 26 180 56V63H0ZM80 63A20 16 0 0 1 120 63Z"/><path d="M0 59Q58 57 83 41Q113 25 180 55" fill="none" stroke="#fffef2" stroke-width="4"/><path d="M13 45V20M13 36L2 28M13 32L25 19M13 30L10 15M23 51V37L31 27" stroke="currentColor" stroke-width="2"/>',
  su: willow + '<path d="M0 60Q24 40 57 54T128 59L70 61L30 70H0Z"/><path d="M41 61Q82 51 160 53" stroke="currentColor" fill="none" stroke-width="3"/>',
  lei: '<path d="M0 62L78 55Q108 37 138 50L180 40V65Z"/>' +
    Array.from({ length: 5 }, (_, i) => `<g transform="translate(${87 - i * 1.65} ${14 + 7.6 * i}) scale(${0.53 + i * .06} .38)">${pavilion}</g>`).join(''),
  san: `<g transform="translate(38 57) scale(.75)">${tower}</g><g transform="translate(82 67) scale(1.3)">${tower}</g><g transform="translate(139 56) scale(.64)">${tower}</g>`,
  ping: `<path d="M0 54Q28 41 58 54L105 58L0 63Z"/><g transform="translate(26 31)">${pavilion}</g>`,
  qu: '<path d="M23 76Q26 52 18 44M60 80Q55 43 65 31M109 79Q100 52 106 46" stroke="currentColor" fill="none"/><ellipse cx="18" cy="45" rx="22" ry="6"/><ellipse cx="98" cy="57" rx="26" ry="6"/><ellipse cx="36" cy="64" rx="38" ry="8"/><path fill="#b2503e" d="M64 40Q50 39 48 24L59 29L64 16L69 29L81 24Q76 40 64 40M105 48Q98 37 108 30Q114 42 105 48"/>',
  hua: '<g fill="#b3492e"><path d="M44 57Q62 37 93 53L108 43L104 57L110 66L92 57Q62 68 44 57M109 37Q127 24 141 36L152 29L149 42L141 38Q123 46 109 37"/><circle fill="#fff" cx="53" cy="55" r="1.5"/></g><path d="M0 32L28 23L50 6L64 4L53 9L32 26L59 22L32 29L0 42Z"/><g fill="#fae6cf"><circle cx="52" cy="8" r="6"/><circle cx="39" cy="15" r="4"/><circle cx="59" cy="22" r="5"/></g>',
  liu: willow + '<path d="M0 48Q48 50 101 26Q63 52 0 53M77 34L66 13L83 26Q93 13 98 25L104 27L96 28Q88 41 77 34"/>',
  shuang: '<path opacity=".85" d="M0 64L24 41L56 9L77 35L95 39L125 16L151 42L180 52V64Z"/><path fill="#f7f3df" opacity=".82" d="M18 44Q75 34 154 41L101 45L121 48L57 47L72 43Z"/>',
  nan: `<path d="M0 65L76 51L93 57L180 49V65Z"/><g transform="translate(94 26) scale(1.22)">${pavilion}</g><path d="M35 30L24 55L28 55L18 61H52L42 55H46ZM58 24L45 56H71Z"/>`
}

/** @param {import('./types').SceneId} id */
export function vignette(id) {
  return `<svg class="print ${id}" viewBox="0 0 180 78" preserveAspectRatio="xMidYMid slice"
    aria-hidden="true" fill="currentColor">
    <circle cx="${id === 'lei' || id === 'nan' ? 50 : 130}" cy="22" r="13" fill="var(--moon,#fff6da)"/>
    <path opacity=".21" d="M0 49L26 28L39 32L70 17L83 31L90 27L125 46L159 20L180 35V52H0Z"/>
    <path opacity=".25" d="M0 50Q18 33 34 41L68 32L82 43L105 33Q129 50 144 36L180 31V53H0Z"/>
    <path fill="#fcf5dd" opacity=".6" d="M0 51Q60 49 180 52V55H0Z"/>
    <path opacity=".65" stroke="#fff9e4" stroke-width="1.5" d="M118 58h24M108 62h28M122 67h20M23 68h48M49 72h40M109 74h47"/>
    ${motifs[id]}
  </svg>`
}
