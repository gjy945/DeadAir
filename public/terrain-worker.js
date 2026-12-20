import { layout } from './levels.js'
import { lighting } from './surfaces.js'
import { terrain } from './terrain.js'
let map, env
self.onmessage = ({ data }) => {
  if (data.init !== undefined) {
    map = layout(data.init)
    env = lighting(map)
    self.postMessage({ ready: true })
    return
  }
  const out = terrain(map, env, map.chunks.get(data.key))
  const transfer = out.data.flatMap((batch) => Object.values(batch).map((a) => a.buffer))
  self.postMessage(out, transfer)
}
