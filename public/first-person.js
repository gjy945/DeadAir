import * as T from './vendor/three.module.min.js'
import { technician, castArm } from './cast.js'
import { furnish } from './loot.js'

export function firstPerson(scene, tex, shadow, lantern, cast) {
  const suit = technician(scene, '', 1, cast, shadow, true)
  suit.root.visible = false
  const rig = new T.Group(),
    hand = new T.Group(),
    item = new T.Group()
  rig.name = 'local-equipment'
  scene.add(rig)
  rig.add(hand)
  hand.add(item)
  const equip = furnish(item, null, true, lantern)
  const pose = castArm(hand, cast)
  rig.visible = false
  let left, poseLeft
  let swap = 0,
    last = '',
    phase = 0,
    moving = 0
  const previous = new T.Quaternion(),
    relative = new T.Quaternion()
  let initialized = false,
    lagX = 0,
    lagY = 0
  function animate(p, cam, t, dt, options, ground) {
    const visible = p.ready && !p.out && !p.down && p.hidden == null && !p.spectating
    if (!visible) {
      initialized = false
      suit.root.visible = rig.visible = false
      return
    }
    suit.update(p, cam, t, dt)
    suit.root.position.y = ground + (p.lift || 0)
    const g = p.gesture,
      progress = g ? Math.min(1, Math.max(0, (t - g.at) / g.duration)) : 0
    const arc = g ? Math.sin(Math.PI * progress) : 0
    const use = g && ['use', 'phone', 'pick'].includes(g.kind)
    const eat = g && ['water', 'bar'].includes(g.kind)
    const toss = g && ['clicker', 'flare'].includes(g.kind)
    const climb = p.airRide?.type === 'climb' || p.airRide?.type === 'traverse'
    const kind = climb ? null : eat ? g.held : p.bag?.[p.slot]
    const reach =
        g?.kind === 'knock'
          ? (0.46 + 0.46 * Math.cos((progress - 0.34) * Math.PI * 5.6)) * arc
          : use
            ? arc
            : 0,
      drink = eat ? arc : 0,
      throwing = toss ? Math.sin(progress * Math.PI * 2) * arc : 0
    if (last !== kind) {
      last = kind
      swap = 1
    }
    swap *= Math.exp(-7 * dt)
    const lower = Math.max(swap, g?.kind === 'slot' ? arc : 0)
    const lamp = kind === 'lamp'
    equip(kind, p.light)
    relative.copy(cam.quaternion).invert().multiply(previous)
    const damp = Math.exp(-dt * 13)
    const inertia = initialized && options.motion && Math.abs(relative.w) > 0.97
    lagX = inertia ? T.MathUtils.clamp(lagX * damp + relative.y * 0.21, -0.024, 0.024) : 0
    lagY = inertia ? T.MathUtils.clamp(lagY * damp + relative.x * 0.16, -0.016, 0.016) : 0
    previous.copy(cam.quaternion)
    initialized = true
    rig.visible = !options.focus || !!g
    rig.position.copy(cam.position)
    rig.quaternion.copy(cam.quaternion)
    moving += ((options.motion && !p.lift && p.gait ? 1 : 0) - moving) * (1 - Math.exp(-dt * 9))
    phase += dt * (p.skiff ? 4.6 : p.scooter ? 2.8 : p.gait === 3 ? 11 : 7)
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
    hand.position.x -= lagX
    hand.position.y += lagY
    hand.rotation.y += lagX * 3
    hand.rotation.x += lagY * 2.5
    if (lamp) {
      hand.position.x += 0.048
      hand.position.y -= 0.012
      hand.rotation.x -= 0.047
      hand.rotation.y += 0.25
      hand.rotation.z += 0.22
    }
    if (left) left.visible = !!climb
    if (climb) {
      if (!left) {
        left = new T.Group()
        rig.add(left)
        left.scale.x = -1
        poseLeft = castArm(left, cast)
      }
      const { age, seconds, type } = p.airRide
      const amount = Math.min(1, age * 4, (seconds - age) * 4)
      const overhead = type === 'traverse'
      const swingPhase = age * (overhead ? 7.1 : 9.8)
      for (const [arm, sign, grip] of [
        [hand, 1, pose],
        [left, -1, poseLeft],
      ]) {
        const offset = sign * Math.cos(swingPhase)
        const advance = sign * Math.sin(swingPhase)
        arm.position.set(
          sign * (0.157 + 0.014 * advance),
          -0.37 + amount * ((overhead ? 0.494 : 0.416) + 0.065 * offset),
          -0.38 - amount * (0.042 + 0.036 * advance),
        )
        arm.rotation.set(0.12 + amount * (overhead ? 0.86 : 0.52) - 0.09 * offset, sign * 0.07, -sign * 0.19)
        grip(advance > -0.56 ? 'grip' : null, amount * (0.52 + 0.34 * offset), 0, 0)
      }
    } else pose(kind, reach, wink, drink)
  }
  animate.suit = suit
  animate.equipment = rig
  return animate
}
