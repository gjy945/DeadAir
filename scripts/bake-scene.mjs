// 输出运行时场景的静态部分。活动门和演员留给实时阴影，重复的模型只写一套三角形。
import { readFileSync, openSync, closeSync, writeSync, mkdirSync } from 'node:fs'
import * as T from '../public/vendor/three.module.min.js'
import { GLTFLoader } from '../public/vendor/GLTFLoader.js'
import { layout, CELL } from '../public/levels.js'
import { columns } from '../public/charts.js'
import { batches, lighting } from '../public/surfaces.js'
import { dress } from '../public/props.js'
import { objectLocations, prepare, placeObject } from '../public/objects.js'

globalThis.self = globalThis
const loader = new GLTFLoader()
loader.register(() => ({ name: 'geometryOnly', loadMaterial: async () => new T.MeshStandardMaterial() }))
const folder = process.env.BAKE_DIR || '.work/irradiance'
mkdirSync(folder, { recursive: true })
for (const n of process.argv.slice(2)) {
  const episode = Number(n)
  const map = layout(episode),
    idx = map.idx,
    env = lighting(map)
  const { faces, rows, lookup } = env.atlas
  const lights = env.lamps
    .filter((l) => !l.off)
    .map((l) => {
      const h =
        idx === 2
          ? 0.11
          : idx === 0
            ? 0.095
            : idx === 7
              ? 0.47
              : idx === 8
                ? 0.27
                : [1, 3, 6].includes(idx)
                  ? 0.4
                  : 0.195
      return [
        l.x,
        env.h - h,
        l.z,
        ...l.tint.map((v) => v * l.energy),
        0,
        0,
        idx === 2 ? 1.19 : idx === 7 || idx === 8 ? 0.213 : 0.594,
        idx === 2 ? 1.19 : 0.245,
      ]
    })
  for (const [k, [a, c]] of env.wells.panes) {
    const i = k % map.w,
      j = Math.floor(k / map.w)
    const low = idx === 2 ? 1.27 : 1.16,
      top = env.h - 0.328
    const tint = [1, 3, 4].includes(idx) ? [0.59, 0.76, 0.9] : [1, 0.765, 0.468]
    const power = idx === 2 ? 2.2 : 1.14
    lights.push([
      (i + 0.5) * CELL + a * 1.14,
      (low + top) * 0.5,
      (j + 0.5) * CELL + c * 1.14,
      ...tint.map((v) => v * power),
      -a,
      -c,
      1.029,
      (top - low) * 0.5,
    ])
  }
  // The guesthouse has two warm wall lamps beside its registration sign.
  if (idx === 7)
    for (const side of [-1, 1]) {
      lights.push([11.5 * CELL + side * 1.87, 1.94, 13 * CELL + 0.265, 1, 0.68, 0.34, 0, 0, -0.12, 0.12])
    }
  const out = openSync(folder + '/' + episode + '.bin', 'w')
  const write = (a) => writeSync(out, Buffer.from(a.buffer, a.byteOffset, a.byteLength))
  const ints = (...list) => write(new Uint32Array(list))
  const floats = (list) => write(new Float32Array(list))
  ints(episode, columns, rows, faces.length, lights.length)
  floats(lights.flat())
  const shell = new Float32Array(faces.length * 11)
  const seen = new Set()
  for (const group of [...map.chunks.values(), null]) {
    const area = {
      ...env,
      bake: () => [1, 1, 1],
      lamps: group?.lamps || [],
      map: {
        ...map,
        ...(group || {
          paths: [],
          obstacles: [],
          landmarkObstacles: map.obstacles.filter((o) => o.i < map.core.w && o.j < map.core.h),
        }),
        items: [],
        markers: [],
        landmarks: !group,
      },
    }
    const scene = { labels: [] }
    const b = batches(area, null, null, scene)
    b.surface = (kind, x, y, z, nx, ny, nz, w, h, shade) => {
      const id = lookup(x, z, nx, ny, nz)
      if (id === undefined || seen.has(id)) throw Error('无法匹配建筑面 ' + [x, z, id])
      seen.add(id)
      shell.set([x, y, z, nx, ny, nz, w, h, ...shade], id * 11)
    }
    dress(b, area, scene)
    const meshes = b.pack()
    for (let k = 3; k < meshes.length; k++) {
      if (k === 4) continue
      const g = meshes[k]
      if (!g.idx.length) continue
      ints(g.position.length / 3, g.idx.length / 3)
      write(g.position)
      write(Uint32Array.from(g.idx))
    }
  }
  ints(0, 0)
  if (seen.size !== faces.length) throw Error('漏烘建筑面 ' + [seen.size, faces.length])
  write(shell)
  for (const [name, places] of objectLocations(env)) {
    // The translucent pendant shades surround the emitters. A solid shadow mesh would black them out.
    if (name.includes('chandelier')) continue
    const data = readFileSync('public/models/' + name + '.glb')
    const gltf = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
    const { batches: pieces, size } = prepare(name, gltf.scene)
    for (const { geometry: g } of pieces) {
      const pos = g.getAttribute('position')
      const index = g.index?.array ?? Uint32Array.from({ length: pos.count }, (_, k) => k)
      ints(pos.count, index.length / 3, places.length)
      write(pos.array)
      write(Uint32Array.from(index))
      for (const p of places) {
        placeObject(p, size)
        floats(p.mat.elements)
      }
    }
  }
  ints(0, 0, 0)
  closeSync(out)
  console.log(episode, faces.length, 'faces', lights.length, 'emitters', columns * 32, rows * 32)
}
