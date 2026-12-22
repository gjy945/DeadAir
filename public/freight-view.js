import * as T from './vendor/three.module.min.js'
import {
  freightBeat,
  crossings,
  line,
  railPoint,
  freightReady,
  stopMetres,
  finishLine,
  stations,
  runaway,
} from './freight.js'
import { CELL, center } from './levels.js'
import { label } from './props.js'

// Use the same scanned steel and the same lighting as the inspection bridge.
// The box runs above a jumping player's head, with floor paint on its centreline.
export function overhead(world, group, box, frame, warning, raw) {
  for (let n = 1; n < line.length; n++) {
    const a = line[n - 1],
      b = line[n],
      x = center((a.i + b.i) / 2),
      z = center((a.j + b.j) / 2)
    const w = Math.abs(a.i - b.i) * CELL,
      d = Math.abs(a.j - b.j) * CELL
    for (const [y, thick, height, m] of [
      [3.63, 0.21, 0.052, raw],
      [3.75, 0.066, 0.19, frame],
      [3.86, 0.21, 0.046, frame],
      [0.009, 0.064, 0.007, warning],
    ]) {
      box(m, x, y, z, w || thick, height, d || thick)
    }
    for (let v = a.d + 1; v < b.d; v += 3) {
      const p = railPoint(v * CELL)
      box(frame, p.x, 4, p.z, w ? 0.27 : 0.79, 0.28, d ? 0.27 : 0.79)
      box(raw, p.x, 3.89, p.z, 0.3, 0.05, 0.3)
      for (const k of [-1, 1]) {
        box(
          warning,
          p.x + k * p.dz * 0.79,
          0.011,
          p.z + k * p.dx * 0.79,
          w ? 0.82 : 0.076,
          0.006,
          d ? 0.82 : 0.076,
        )
        box(raw, p.x + k * p.dz * 0.11, 3.68, p.z + k * p.dx * 0.11, 0.09, 0.081, 0.09)
      }
    }
  }
  for (const z of crossings) {
    const p = railPoint(z.at)
    const yaw = Math.atan2(-p.dx, -p.dz)
    for (const d of [z.at, z.at + z.span]) {
      const a = railPoint(d)
      box(warning, a.x, 0.013, a.z, a.dx ? 0.18 : 5, 0.01, a.dz ? 0.18 : 5)
      box(frame, a.x, 3.38, a.z, a.dx ? 0.16 : 5, 0.148, a.dz ? 0.16 : 5)
    }
    label(
      z.sign,
      p.x - p.dz * 1.19,
      3.06,
      p.z + p.dx * 1.19,
      1.95,
      0.43,
      yaw,
      0x212723,
      0xc79048,
      group,
      '货运安全',
    )
  }
  const carriage = new T.Group()
  group.add(carriage)
  const gl = world.map.cast.cardboard_box_01
  const cargo = gl.scene.clone(true),
    size = gl.bounds.getSize(new T.Vector3())
  const scale = 0.69 / Math.max(size.x, size.y, size.z)
  cargo.scale.multiplyScalar(scale)
  cargo.position.sub(gl.bounds.getCenter(new T.Vector3()).multiplyScalar(scale))
  cargo.position.y += 3.01
  carriage.add(cargo)
  function part(m, x, y, z, w, h, d) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m)
    mesh.position.set(x, y, z)
    carriage.add(mesh)
  }
  part(frame, 0, 3.52, 0, 0.48, 0.16, 0.72)
  part(warning, 0, 2.65, 0, 0.92, 0.073, 0.84)
  for (const a of [-1, 1]) for (const b of [-1, 1]) part(raw, a * 0.39, 3.06, b * 0.33, 0.04, 0.82, 0.041)
  for (const sign of [-1, 1]) {
    part(frame, 0, 2.74, 0.395 * sign, 0.88, 0.12, 0.043)
    part(frame, 0.43 * sign, 2.74, 0, 0.04, 0.12, 0.8)
    part(warning, sign * 0.18, 3.39, 0, 0.063, 0.04, 0.76)
  }
  const bulb = new T.MeshStandardMaterial({ color: 0xc98438, roughness: 0.4, emissive: 0xff9e29 })
  part(bulb, 0, 2.567, 0, 0.37, 0.095, 0.37)
  const glow = new T.PointLight(0xffae52, 0, 6.4, 2)
  glow.position.set(0, 2.45, 0)
  carriage.add(glow)
  const faces = []
  for (const o of world.map.items)
    if (o.kind === 'freight') {
      const sign = o.side
      const dial = new T.Mesh(new T.CylinderGeometry(0.068, 0.084, 0.072, 28), bulb.clone())
      dial.rotation.x = Math.PI / 2
      dial.position.set(o.x, 1.24, o.z - sign * 0.298)
      group.add(dial)
      // The cold store has cast handwheels. The counting station uses the pipes
      // themselves as resonators, with a short visual repeat for hard-of-hearing players.
      let actuator
      if (o.station === 1 || o.station === 2) {
        const pipe = new T.Mesh(new T.CylinderGeometry(0.079, 0.079, 3.99, 24), raw)
        const dx = -1.08
        pipe.position.set(o.x + dx, 2.03, o.z - sign * 0.164)
        group.add(pipe)
        const branch = new T.Mesh(new T.CylinderGeometry(0.062, 0.062, -dx, 24), raw)
        branch.position.set(o.x + dx * 0.5, 1.24, pipe.position.z)
        branch.rotation.z = Math.PI / 2
        group.add(branch)
        for (const height of [0.59, 1.52, 2.91, 3.76]) {
          const collar = new T.Mesh(new T.CylinderGeometry(0.114, 0.114, 0.092, 28), frame)
          collar.position.set(pipe.position.x, height, pipe.position.z)
          group.add(collar)
        }
        if (o.station === 1) {
          actuator = new T.Group()
          actuator.position.set(o.x, 1.24, o.z - sign * 0.346)
          const rim = new T.Mesh(new T.TorusGeometry(0.181, 0.019, 12, 40), warning)
          actuator.add(rim)
          for (let k = 0; k < 3; k++) {
            const spoke = new T.Mesh(new T.BoxGeometry(0.354, 0.017, 0.02), frame)
            spoke.rotation.z = (k * Math.PI) / 3
            actuator.add(spoke)
          }
          group.add(actuator)
        }
      }
      if (o.station === 3 || o.station === 6) {
        actuator = new T.Group()
        actuator.position.set(o.x, 1.24, o.z - sign * 0.312)
        for (const a of [-1, 1]) {
          const prong = new T.Mesh(new T.BoxGeometry(0.022, 0.245, 0.021), raw)
          prong.position.set(a * 0.094, 0.1, 0)
          actuator.add(prong)
        }
        const grip = new T.Mesh(new T.CylinderGeometry(0.031, 0.031, 0.25, 20), frame)
        grip.position.y = 0.221
        grip.rotation.z = Math.PI / 2
        actuator.add(grip)
        group.add(actuator)
      }
      faces.push([o, dial, actuator])
      if (o.button === 1)
        label(
          stations[o.station][0],
          o.x,
          2.42,
          o.z - sign * 0.06,
          1.95,
          0.43,
          o.rot,
          0x2e302c,
          0xb3a886,
          group,
          '货运线　' + String(o.station + 1).padStart(2, '0'),
        )
    }
  let position
  return (s, dt, t, flicker) => {
    const f = s.freight
    if (!f) return
    const active = freightReady(s) && f.distance < finishLine
    if (position == null || Math.abs(f.distance - position) > 2) position = f.distance
    position += (f.distance - position) * (1 - Math.exp(-dt * 19))
    const p = railPoint(position)
    carriage.position.set(p.x, 0, p.z)
    const angle = Math.atan2(p.dx, p.dz)
    carriage.rotation.y +=
      Math.atan2(Math.sin(angle - carriage.rotation.y), Math.cos(angle - carriage.rotation.y)) *
      (1 - Math.exp(-dt * 5))
    carriage.rotation.z = Math.sin(t * 3.3) * 0.007 * (f.moving ? 1 : 0.12)
    const flashing = flicker && (runaway(f.stop) || s.blackout > 0)
    const power = active ? (flashing ? 0.6 + 0.39 * Math.sin(t * 9) : 0.94) : 0.04
    bulb.emissiveIntensity = power * 1.6
    glow.intensity = power * 6.8
    world.u.cargoLamp.value.set(p.x, 2.45, p.z, power)
    const beat = freightBeat(s, t)
    for (const [o, dial, actuator] of faces) {
      const live = o.station === f.stop && f.distance >= stopMetres[o.station]
      if (actuator) {
        const on = f.stop > o.station || (live && f.step > 0 && o.button === f.pressed)
        const axis = o.station === 1 ? 'z' : 'x'
        const end = o.station === 1 ? (on ? 2.7 : 0) : o.side * (on ? 2.48 : 0.41)
        actuator.rotation[axis] += (end - actuator.rotation[axis]) * (1 - Math.exp(-dt * 6))
      }
      dial.material.emissive.setHex(o.station < f.stop ? 0x275841 : live ? 0xe38a2f : 0x271c0a)
      dial.material.emissiveIntensity =
        live && o.station === 2
          ? beat?.button === o.button
            ? flicker
              ? 3.6
              : 1.2
            : 0.1
          : live
            ? 0.91 + 0.16 * Math.sin(t * 3)
            : 0.7
      dial.position.z =
        o.z -
        o.side *
          (0.298 -
            (live && o.button === f.pressed && f.last != null
              ? Math.max(0, 1 - (t - f.last) * 6) * 0.034
              : 0))
    }
  }
}
