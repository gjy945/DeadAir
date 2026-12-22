import * as T from './vendor/three.module.min.js'
import { at, tunnels, tile, stations } from './sewer.js'
const { sin, cos, PI } = Math
export const fixtures = [
  'boiler-room',
  'hanging-cable-loom',
  'cable-riser',
  'extension-ladder',
  'rubble-heap-medium',
  'rubble-heap-small',
]
export const salvage = {
  old_tyre: 'models',
  portable_generator: 'models',
  rusted_wheel_rim_01: 'models',
  'pine-supply-crate-broken': 'desert',
  'jerry-can': 'desert',
  'wall-exhaust-fan': 'court',
  'louvred-wall-vent': 'city',
  'traffic-cone': 'city',
  'canvas-backpack-bedroll': 'desert',
  'steel-canteen': 'desert',
  'folded-towel-stack': 'coast',
}
export function fitOut(v) {
  const prop = (...args) => v.prop(...args)
  const room = v.put('boiler-room', 284, -0.045, 10)
  room.getObjectByName('wall_front').visible = false
  // Keep the source tank, pipework, furnace and return wheels in their local frame.
  v.wheels = [2, 3].map((n) => room.getObjectByName('valve_wheel_' + n))
  // A lost wheel leaves an exposed stem. The two remaining return valves
  // correspond to the two operable handles on the east wall.
  // The third handwheel is baked into the pipe manifold in the source GLB.
  // Omit its ring and spokes, keeping its stem and the pipe behind it.
  const pipework = room.getObjectByName('pipework')
  pipework.updateWorldMatrix(true, true)
  const local = new T.Matrix4().copy(pipework.matrixWorld).invert()
  pipework.traverse((manifold) => {
    if (!manifold.isMesh) return
    const relative = new T.Matrix4().multiplyMatrices(local, manifold.matrixWorld)
    const geo = manifold.geometry.clone(),
      xyz = geo.attributes.position
    const keep = [],
      pt = new T.Vector3()
    if (!geo.index) return
    for (let i = 0; i < geo.index.count; i += 3) {
      const tri = [geo.index.getX(i), geo.index.getX(i + 1), geo.index.getX(i + 2)]
      if (
        !tri.every((id) => {
          pt.fromBufferAttribute(xyz, id).applyMatrix4(relative)
          return Math.abs(pt.x - 4.015) < 0.026 && Math.hypot(pt.y - 1.3, pt.z - 1.15) < 0.15
        })
      )
        keep.push(...tri)
    }
    geo.setIndex(keep)
    manifold.geometry = geo
  })
  const black = v.surface('drain')
  black.color.setHex(0x151111)
  const recess = new T.Mesh(new T.BoxGeometry(1.59, 2.12, 0.07), black)
  recess.position.set(284, 1.03, 6.15)
  recess.receiveShadow = true
  v.root.add(recess)
  for (const sign of [-1, 1]) {
    const rail = prop('steam-pipe-run', 284 + sign * 0.84, 1.08, 6.21, 2.14)
    rail.rotation.z = PI / 2
  }
  v.hatch = prop('street-gully-grate', 284, 1.05, 6.26, 1.64)
  v.hatch.rotation.x = PI / 2
  v.hatch.scale.z *= 1.51
  v.hatch.scale.y *= 0.21
  const stone = v.surface('soot')
  function wall(x, y, w, h) {
    const g = new T.BoxGeometry(w, h, 0.27)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2, (uv.getY(i) * h) / 2)
    const panel = new T.Mesh(g, stone)
    panel.position.set(x, y, 14.12)
    panel.castShadow = panel.receiveShadow = true
    v.root.add(panel)
  }
  for (const s of [-1, 1]) wall(284 + s * 3.44, 2, 3.52, 4.21)
  wall(284, 2.69, 3.37, 2.94)
  v.shafts.push(
    { x: 281.8, z: 11.27, h: 1.11, warm: true, power: 9.83 },
    { x: 286.8, z: 10.6, h: 3.19, power: 11.8 },
    { x: 284, z: 7.15, h: 1.61, warm: true, power: 2.1 },
  )
  prop('old_gas_mask', 281.83, 0.006, 11.34, 0.44, 0.34)
  prop('metal_toolbox', 280.42, 0.002, 11.62, 0.76, 1.16)
  prop('rubble-heap-small', 284.92, -0.045, 6.23, 1.64, 0.14)
  prop('rubble-heap-medium', 286.69, -0.055, 13.55, 1.89, 0.34)
  prop('cable-riser', 287.85, 0, 13.5, 3.77, -0.95)
  for (let k = 0; k < 3; k++)
    prop('hanging-cable-loom', 286.72 + 0.36 * k, 2.45 + 0.16 * k, 13.8, 1.57, -0.11 * k)
  // Salt stains, impact debris and electrical cable follow the pipe banks;
  // keep the free strip along the water open for a crawling player.
  for (const a of tunnels.values()) {
    if (!a.line) continue
    const f = (a.i * 3623 + a.j * 523) % 47,
      side = sin(a.k * 4.92) > 0 ? 1 : -1
    const bank = (name, offset, y, u, len, angle = 0) =>
      prop(name, a.x + (a.ns ? offset : u), y, a.z + (a.ns ? u : offset), len, (a.ns ? -PI / 2 : 0) + angle)
    if (f < 13 || a.vent) {
      const o = bank(
        f < 4 ? 'rubble-heap-medium' : 'rubble-heap-small',
        1.49 * side,
        -0.059,
        cos(a.k),
        0.7 + 0.63 * Math.abs(cos(a.k * 3)),
        a.k,
      )
      o.scale.y *= 0.71
    }
    if (f === 17 || f === 3 || a.shaft)
      bank('hanging-cable-loom', 1.53 * side, 0.38, -0.54, 0.73, side > 0 ? 0 : PI)
    if (f === 13 || f === 16) bank('cable-riser', 1.49 * side, 0.01, 0.31, 1.08)
    if (f === 2 || f === 41) bank('louvred-wall-vent', 1.58 * side, 0.17, -0.52, 0.71, side > 0 ? 0 : PI)
    if (f === 8) bank('old_tyre', 1.42 * side, -0.035, 0.2, 0.47, a.k)
  }
  // Each place has its own history: a hurried descent, a washed-out repair
  // bay, a snagged pump, pressure taps and the collapsed scaffold by the dock.
  for (const [i, j] of [
    [20, 104],
    [20, 94],
    [34, 72],
    [16, 62],
    [42, 37],
    [78, 64],
    [58, 85],
    [91, 94],
    [109, 57],
    [94, 17],
  ]) {
    const a = at(i, j),
      side = tile(a.x, a.z).ns
    const put = (id, u, d, h, y = 0, yaw = 0) =>
      prop(id, a.x + (side ? u : d), y, a.z + (side ? d : u), h, (side ? 0 : PI / 2) + yaw)
    if (i === 20) {
      put('canvas-backpack-bedroll', -1.33, -0.87, 0.43, 0.01, 0.21)
      put('steel-canteen', -1.09, -0.48, 0.25, 0.02, -0.72)
      put('rubble-heap-medium', 1.57, -2.2, 1.15, -0.1)
      put('traffic-cone', 1.13, -2.22, 0.48, 0.012, 0.3)
    } else if (i === 34 || i === 16) {
      put('pine-supply-crate-broken', 1.28, -0.39, 0.69, 0.01, 0.15)
      put('jerry-can', 1.18, 0.18, 0.43, 0.006, 0.15)
      put('rubble-heap-medium', -1.46, -1.39, 1.66, -0.12)
      put('rusted_wheel_rim_01', -1.29, -1.46, 0.43, 0.008, 0.54)
    } else if (i === 78 || i === 58) {
      put('portable_generator', -1.19, -1.2, 0.78, 0.015, 0.12)
      put('cable-riser', -1.49, -1.87, 1.13)
      for (let k = 0; k < 4; k++) {
        put('hanging-cable-loom', -1.49, -0.6 - k * 0.61, 1.18, 0.16 + 0.05 * k, PI / 2)
        put('steam-pipe-run', 1.54, 0.46 + k * 2.4, 2.38, 0.03, PI / 2)
      }
      put('wall-exhaust-fan', 1.51, -1.68, 0.79, 0.16, -PI / 2)
      put('jerry-can', -1.24, -0.56, 0.35, 0.008, 0.17)
    } else if (i === 94) {
      const ladder = put('extension-ladder', 1.48, -0.06, 1.63, 0.59, 0)
      ladder.rotation.z = PI / 2
      ladder.scale.z *= 1.83
      put('hanging-cable-loom', 1.37, 0.44, 0.68, 0.41, -PI / 2)
    } else {
      put('rubble-heap-medium', -1.45, -1.73, 1.35, -0.06)
      put('rubble-heap-small', 1.43, 1.1, 0.95, -0.04)
      put('wooden-pallet-grey', -1.27, -1.96, 0.85, 0.04, 0.14)
      put('trashbag', -1.28, 0.15, 0.5, 0.01, 0.2)
      put('old_tyre', -1.31, 0.53, 0.51, 0.01, 0.4)
    }
  }
}
