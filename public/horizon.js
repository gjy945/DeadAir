import { CELL, keyOf, tile } from './levels.js'

// 以地图对角线而非画质决定远裁面。外围树冠、屋檐和镜像相机也留出余量。
export const horizon = (map) =>
  map.l?.deep || map.l?.aerie || map.l?.summit ? 8800 : Math.ceil(Math.hypot(map.w * CELL, map.h * CELL, map.shaft ? map.space.ceiling : 32)) + 64

// 在四个方向扫过连续的实墙，计算整格内任意相机都看不见的角度。
// 在斜率空间中只扣掉整段墙能完全盖住的光线。开关门、柱子、矮桌均不能剔除后方分块。
export function sightChunks(map, p) {
  if (map.ramp?.contains(p.x, p.z)) p = map.ramp.mouth
  const x = tile(p.x),
    z = tile(p.z),
    s = map.stride
  const set = new Set()
  function mark(i, j) {
    const key = keyOf(Math.floor(i / s), Math.floor(j / s))
    if (map.chunks.has(key)) set.add(key)
  }
  // 包住探头、第三人称跟随、反射镜头和贴墙物件的宽度。
  const margin = 2
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    let rays = [[-1, 1]]
    for (let d = 0; rays.length; d++) {
      const i = x + dx * d,
        j = z + dz * d
      if (i < 0 || j < 0 || i >= map.w || j >= map.h) break
      const coord = dx ? z : x,
        width = dx ? map.h : map.w
      const cuts = []
      for (const [lo, hi] of rays) {
        const left = Math.max(-coord, Math.floor(lo * d - margin))
        const right = Math.min(width - 1 - coord, Math.ceil(hi * d + margin))
        let start
        for (let n = left; n <= right; n++) {
          const a = i + n * Math.abs(dz),
            b = j + n * Math.abs(dx)
          mark(a, b)
          if (map.at(a, b) === '#') start ??= n
          if (start != null && (map.at(a, b) !== '#' || n === right)) {
            const end = map.at(a, b) === '#' ? n : n - 1
            if (d > 2 && end - start + 1 > margin * 2)
              cuts.push([(start - 0.5 + margin) / d, (end + 0.5 - margin) / d])
            start = null
          }
        }
      }
      for (const [a, b] of cuts) {
        const remain = []
        for (const [lo, hi] of rays) {
          if (a > lo) remain.push([lo, Math.min(hi, a)])
          if (b < hi) remain.push([Math.max(lo, b), hi])
        }
        rays = remain
      }
    }
  }
  return set
}
