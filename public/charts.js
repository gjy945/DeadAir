import { CELL, dirs } from './levels.js'

// 每块静态表面独占 32×32 个像素。索引按全图行走格排序，加载分块的次序不影响 UV。
export const columns = 112
export function charts(map, sky, height) {
  const indices = new Map()
  const faces = []
  function key(x, z, nx, ny, nz) {
    return (Math.round(z * 100) * 65536 + Math.round(x * 100)) * 9 + (ny ? ny + 1 : nx ? nx + 4 : nz + 7)
  }
  function add(x, y, z, nx, ny, nz, w, h) {
    const id = key(x, z, nx, ny, nz)
    if (indices.has(id)) throw Error('重复的建筑面 ' + id)
    indices.set(id, faces.length)
    faces.push({ x, y, z, nx, ny, nz, w, h })
  }
  for (const { x, z, i, j, s } of map.paths.concat(map.obstacles)) {
    add(x, 0, z, 0, 1, 0, CELL, CELL)
    if (!sky?.[j * map.w + i]) add(x, height, z, 0, -1, 0, CELL, CELL)
    for (const [a, c] of dirs) {
      if (map.at(i + a, j + c) === '#')
        add(x + a * CELL * 0.5, height / 2, z + c * CELL * 0.5, -a, 0, -c, CELL, height)
      if (s === 'P') {
        const r = map.idx === 3 ? 0.48 : map.idx === 0 ? 0.61 : 0.59
        add(x + a * r, height / 2, z + c * r, a, 0, c, r * 2, height)
      }
    }
  }
  const rows = Math.ceil(faces.length / columns)
  return {
    faces,
    rows,
    lookup(x, z, nx, ny, nz) {
      return indices.get(key(x, z, nx, ny, nz))
    },
  }
}
