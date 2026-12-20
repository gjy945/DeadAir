import * as T from './vendor/three.module.min.js'
import { technician } from './technician.js'
import { furnish } from './loot.js'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { bindRigid } from './skinning.js'

export function firstPerson(scene, tex, shadow) {
  const suit = technician(scene, '', 1, tex, shadow, true)
  suit.root.visible = false
  const rig = new T.Group(),
    hand = new T.Group(),
    palm = new T.Group(),
    item = new T.Group()
  scene.add(rig)
  rig.add(hand)
  hand.add(palm)
  hand.add(item)
  const equip = furnish(item, null, true)
  const cloth = new T.MeshStandardMaterial({
    color: 0xc57a2c,
    map: tex.denim_fabric_05,
    normalMap: tex['denim_fabric_05-n'],
    roughness: 0.78,
  })
  const glove = new T.MeshStandardMaterial({
    color: 0x3d3934,
    map: tex.leather_white,
    normalMap: tex['leather_white-n'],
    roughness: 0.62,
  })
  const band = new T.MeshStandardMaterial({ color: 0xaaa08a, metalness: 0.34 })
  const part = (parent, geo, m, x, y, z) => {
    const n = new T.Mesh(geo, m)
    parent.add(n)
    n.position.set(x, y, z)
    return n
  }
  const pad = (parent, m, w, h, d, x, y, z) =>
    part(parent, new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.36), m, x, y, z)
  const sleeve = new T.Group()
  palm.add(sleeve)
  sleeve.position.set(0.023, -0.025, 0.065)
  sleeve.rotation.set(0.48, 0.24, -0.23)
  const cuff = (r, h, z, m) => {
    const n = part(sleeve, new T.CylinderGeometry(r, r * 1.07, h, 22), m, 0, 0, z)
    n.rotation.x = Math.PI / 2
    return n
  }
  cuff(0.071, 0.39, 0.24, cloth)
  cuff(0.065, 0.075, 0.025, glove)
  cuff(0.073, 0.014, 0.055, band)
  for (let i = 0; i < 6; i++)
    cuff(0.072 + i * 0.002, 0.025, 0.08 + i * 0.042, i === 2 ? band : cloth).rotation.y = 0.06 * Math.sin(i)
  pad(palm, glove, 0.103, 0.111, 0.137, 0.043, -0.023, 0.016)
  pad(palm, glove, 0.086, 0.039, 0.049, -0.015, 0.037, 0.033).rotation.y = 0.48
  const fingers = []
  for (let i = 0; i < 4; i++) {
    const knuckle = new T.Group()
    palm.add(knuckle)
    fingers.push(knuckle)
    knuckle.position.set(0.044, 0.025 - i * 0.024, -0.026)
    pad(knuckle, glove, 0.039, 0.026, 0.072, 0, 0, -0.025)
    pad(knuckle, glove, 0.078, 0.025, 0.03, -0.028, 0, -0.057)
    pad(knuckle, glove, 0.029, 0.025, 0.045, -0.061, 0, -0.045)
  }
  bindRigid(palm)
  rig.visible = false
  let swap = 0,
    last = '',
    phase = 0,
    moving = 0
  return (p, cam, t, dt, options, ground) => {
    const visible = p.ready && !p.out && !p.down && p.hidden == null && !p.spectating
    if (!visible) {
      suit.root.visible = rig.visible = false
      return
    }
    suit.update(p, cam, t, dt)
    suit.root.position.y = ground + (p.lift || 0)
    const g = p.gesture,
      progress = g ? Math.min(1, Math.max(0, (t - g.at) / g.duration)) : 0
    const arc = g ? Math.sin(Math.PI * progress) : 0
    const use = g && ['use', 'phone', 'rescue', 'pick'].includes(g.kind)
    const eat = g && ['water', 'bar'].includes(g.kind)
    const toss = g && ['clicker', 'flare'].includes(g.kind)
    const kind = eat ? g.held : p.bag?.[p.slot]
    const reach = use ? arc : 0,
      drink = eat ? arc : 0,
      throwing = toss ? Math.sin(progress * Math.PI * 2) * arc : 0
    if (last !== kind) {
      last = kind
      swap = 1
    }
    swap *= Math.exp(-7 * dt)
    const lower = Math.max(swap, g?.kind === 'slot' ? arc : 0)
    equip(kind, p.light)
    rig.visible = !options.focus || !!g
    rig.position.copy(cam.position)
    rig.quaternion.copy(cam.quaternion)
    moving += ((options.motion && !p.lift && p.gait ? 1 : 0) - moving) * (1 - Math.exp(-dt * 9))
    phase += dt * (p.gait === 3 ? 11 : 7)
    const swing = Math.sin(phase) * moving
    const low = Math.max(0, -p.pitch - 0.54)
    const h = kind ? 0.166 : 0.374
    const dial = g?.kind === 'redial' ? arc : 0
    const wink = g?.kind === 'lamp' ? arc : 0
    hand.position.set(
      0.194 - 0.096 * dial + 0.013 * swing - 0.119 * reach - 0.161 * drink + 0.019 * throwing,
      -h +
        0.008 * Math.sin(2 * phase) * moving +
        (kind ? 0.012 : 0.19) * dial +
        0.19 * reach -
        0.15 * reach * (kind ? 1 : 0) +
        0.153 * drink +
        0.125 * throwing -
        0.21 * lower -
        0.011 * wink +
        0.065 * low,
      -0.405 - 0.02 * swing - 0.215 * reach + 0.226 * drink + 0.19 * throwing - 0.03 * low,
    )
    hand.rotation.set(
      0.08 + 0.055 * swing + 0.77 * drink - 0.52 * throwing + 0.105 * wink,
      0.145 + 0.04 * swing,
      -0.16 + 0.91 * dial + 0.018 * swing + 0.47 * drink,
    )
    if (kind === 'lamp') hand.rotation.x -= 0.08
    for (const [i, f] of fingers.entries()) f.rotation.y = reach * (i === 0 ? -0.71 : -0.24)
  }
}
