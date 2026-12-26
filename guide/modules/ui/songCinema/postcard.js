/* Generated from src/ui/songCinema/postcard.js by scripts/build_guide.mjs */
import { westLake } from './weather.js'

const song = '"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif'

/**
 * Copy pixels before the first await, including when the WebGL canvas is transient.
 * @param {import('./types').Frame} frame
 * @param {import('./types').Postcard} [options]
 * @returns {Promise<Blob>}
 */
export async function composeSongPostcard(frame, { scene, coordinates } = {}) {
  if (!frame?.width || !frame.height) throw new Error('画布尚未就绪')
  const paper = document.createElement('canvas')
  paper.width = 1920
  paper.height = 1080
  const ctx = paper.getContext('2d')
  if (!ctx) throw new Error('无法创建画卷')

  const ink = '#163f40', gold = '#bba06a', silk = '#f6f1df'
  ctx.fillStyle = silk
  ctx.fillRect(0, 0, 1920, 1080)
  // A narrow mount and separate colophon keep the verse readable on snow and at night.
  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, 1872, 1032)
  const w = 1572, h = 922
  const scale = Math.max(w / frame.width, h / frame.height)
  const sw = w / scale, sh = h / scale
  ctx.drawImage(frame, (frame.width - sw) / 2, (frame.height - sh) / 2, sw, sh, 44, 44, w, h)
  ctx.strokeRect(44, 44, w, h)
  ctx.strokeRect(1640, 44, 236, 992)

  /** @param {string} text @param {number} x @param {number} y @param {number} step */
  function column(text, x, y, step) {
    Array.from(text).forEach((c, i) => ctx?.fillText(c, x, y + step * i))
  }
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '600 50px ' + song
  column(scene?.name ?? '西湖入画', 1819, 121, 65)
  ctx.font = '36px ' + song
  const lines = scene?.verse ?? ['一叶轻舟穿柳色', '满湖烟水入长卷']
  column(lines[0], 1743, 267, 52)
  column(lines[1], 1691, 304, 52)
  ctx.font = '27px ' + song
  column('钱塘湖上', 1819, 684, 36)
  ctx.save()
  ctx.translate(1818, 912)
  ctx.rotate(-0.037)
  ctx.fillStyle = '#ad3827'
  ctx.fillRect(-40, -40, 80, 80)
  ctx.strokeStyle = silk
  ctx.strokeRect(-36, -36, 72, 72)
  ctx.fillStyle = silk
  ctx.font = 'bold 30px ' + song
  column('西湖', 16, -15, 32)
  column('入画', -16, -15, 32)
  ctx.restore()

  const { latitude, longitude } = coordinates ?? westLake
  const position = Math.abs(latitude).toFixed(4) + '° ' + (latitude >= 0 ? 'N' : 'S') +
    '    ' + Math.abs(longitude).toFixed(4) + '° ' + (longitude >= 0 ? 'E' : 'W')
  ctx.textAlign = 'left'
  ctx.font = '600 27px ' + song
  ctx.fillText('杭 州  ·  西 湖     /     ' + (scene?.name ?? '湖山全景'), 52, 1001)
  ctx.textAlign = 'right'
  ctx.font = '23px ' + song
  ctx.fillText((coordinates ? '取景点' : '西湖原点') + '    ' + position, 1610, 1001)

  return new Promise((resolve, reject) => paper.toBlob(blob =>
    blob ? resolve(blob) : reject(new Error('无法编码画卷')), 'image/png'))
}
