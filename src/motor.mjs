import { donor, rushAt } from '../public/motor-ramp.js'
export function useMotor(g, p, o) {
  const s = g.state,
    step = s.repair || 0
  if (!s.open) return g.say('西侧配电箱还没送电。', 'click', p.id)
  if (step === 3 && o.slot === 3) return g.evacuate(p)
  if (o.slot === 0 && step === 0) {
    s.repair = 1
    g.say('拿到电瓶了。二楼有辆车还在打双闪，拆它的启动继电器。', 'gear')
  } else if ((o.slot === 1 || o.slot === 2) && step === 1) {
    if (o.slot !== donor(s)) {
      g.alarm(p, true)
      return g.say('继电器烧穿了，防盗器响了！', 'alarm')
    }
    s.repair = 2
    g.say('继电器完好。去楼顶装车。', 'gear')
  } else if (o.slot === 3 && step === 2) {
    s.repair = 3
    g.say('车发动了。靠近车头按 F 上车。', 'ignition')
  } else
    return g.say(
      ['先去地下一层取电瓶。', '还缺二楼的启动继电器。', '零件齐了，去楼顶。', '车在楼顶等你。'][step],
      'click',
      p.id,
    )
}
export function rampTraffic(g, lose) {
  const s = g.state,
    t = g.time
  const active = (p) => p.ready && !p.out && !p.down && p.hidden == null && p.immune <= 0
  if (!s.rush && s.open && t >= (g.nextRush || 0)) {
    const p = g.players.find((p) => active(p) && p.x > 128 && p.x < 155 && Math.abs(p.z - 211.25) < 1.85)
    if (!p) return
    s.rush = { at: t, baseY: p.baseY || 0, sign: p.x < 141.7 ? -1 : 1 }
    g.nextRush = t + 9
    g.say('', 'ignition', p.id)
  }
  if (!s.rush) return
  const car = rushAt(s.rush, t)
  if (car.d > 38.4) {
    delete s.rush
    return
  }
  if (car.warning) return
  for (const p of g.players)
    if (
      active(p) &&
      Math.abs((p.baseY || 0) - car.baseY) < 0.25 &&
      Math.abs(car.x - p.x) < 2.35 &&
      Math.abs(p.z - car.z) < 1.12
    )
      lose(g, p, '没躲开回转道上的车', 'impact')
}
