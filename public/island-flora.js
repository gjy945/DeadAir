import { elevation, radius, posts } from './island.js'

// A fixed seed per square of shoreline keeps the same plants in both players' views.
// Only the smallest details taper out. The island, paths and silhouette stay resident.
export function growth(x, z) {
  return (
    0.52 +
    0.22 * Math.sin(x * 0.38 + Math.sin(z * 0.32)) +
    0.19 * Math.cos(z * 0.63 - x * 0.14) +
    0.14 * Math.sin(x * 1.19 + z * 0.79)
  )
}
export const patchSize = 5
export function shorePatch(i, j, pathAt) {
  let seed = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 97
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const plants = []
  for (let k = 0; k < 26; k++) {
    const x = (i + random()) * patchSize,
      z = (j + random()) * patchSize
    const y = elevation(x, z)
    if (y < -0.13 || radius(x, z) < 13) continue
    const path = pathAt(x, z)
    const energy = growth(x, z) - path * 0.66
    const scale = 0.35 + random() * 0.69
    const angle = random() * Math.PI * 2
    if (random() < 0.12 + 0.16 * path || y < 0.57) {
      if (y < 0.57 && random() < 0.67) continue
      const pebble = scale * (0.24 + random() ** 3 * (path > 0.47 ? 0.36 : 0.94))
      plants.push({
        id: 'reef-rock-small',
        x,
        z,
        y: y - 0.09 * pebble,
        angle,
        scale: pebble,
        h: pebble * 0.73,
      })
    } else if (energy > random() * 0.89 && path < 0.82) {
      const nearWork = posts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 9)
      const fern = !nearWork && energy > 0.63 && random() < 0.09
      const id = fern ? 'bracken-fern' : random() < 0.22 ? 'meadow-grass-patch' : 'meadow-grass-patch-far'
      const h = (nearWork ? 0.24 : 0.72) * (0.22 + energy) * scale
      plants.push({ id, x, z, y: y - 0.039, angle, scale, h })
    }
  }
  return plants
}
