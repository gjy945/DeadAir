import { sequence } from './story.js'
export const soundNames = ['泼水', '马达', '撕纸', '脚步', '摔门']
export const places = ['水房', '机房', '收发室']
// 每一对跨接线只在它所在的列交叉。记录源端到插孔的映射，绘制时使用同一份走线。
export function switchboard(nonce) {
  let seed = (nonce ^ 0x6b43d7ab) >>> 0
  const random = (n) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return Math.floor((seed * n) / 4294967296)
  }
  const sources = [0, 1, 2, 3, 4]
  for (let k = 4; k > 0; k--) {
    const j = random(k + 1)
    ;[sources[j], sources[k]] = [sources[k], sources[j]]
  }
  const paths = sources.map((_, i) => [i])
  let last = -1
  for (let k = 0; k < 7; k++) {
    let pair = random(4)
    if (pair === last) pair = (pair + 1 + random(3)) % 4
    last = pair
    for (const path of paths) {
      const y = path.at(-1)
      path.push(y === pair ? y + 1 : y === pair + 1 ? y - 1 : y)
    }
  }
  return { sources, paths }
}
export function wired(nonce, pins) {
  const { sources, paths } = switchboard(nonce)
  return (
    pins.length === 3 && sequence(nonce).every((tone, i) => paths[sources.indexOf(tone)].at(-1) === pins[i])
  )
}
export function lineCaption(nonce) {
  return sequence(nonce)
    .map((k) => soundNames[k])
    .join('　/　')
}
