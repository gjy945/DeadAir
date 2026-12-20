import { batches } from './surfaces.js'
import { dress } from './props.js'

// 静态灯具与建筑结构都在后台构建。带表针、发光二极管的交互物件留给主线程。
export function terrain(map, env, chunk) {
  const labels = [],
    scope = { labels }
  const floor = { ...map, ...chunk, items: [], landmarks: false }
  const area = { ...env, map: floor, lamps: chunk.lamps }
  const batch = batches(area, null, null, scope)
  const { glows } = dress(batch, area, scope)
  return { key: chunk.key, labels, glows, data: batch.pack() }
}
