import {
  along,
  lateral,
  goals,
  springSide,
  temperature,
  steam,
  place,
  angleAt,
  delta,
  pool,
  springHint,
} from '../public/springs.js'
export function initSprings(g) {
  g.state.springs = { time: 0, charge: 0, exposure: 0, probe: null }
}
export function springPoint(g) {
  const n = g.state.done.length
  if (n === 0) return place(0)
  if (n === 3) return place(28)
  if (n === 4) return place(338, 7 * springSide(g.state.nonce))
  if (n === 13) return place(3249.8)
  return goals[n - 1]
}
export function restoreSprings(g, v) {
  if (
    !v?.continuous ||
    v.level !== 28 ||
    v.rev !== 4 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 13 ||
    v.done.some((x, i) => x !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state
  s.done = v.done.slice()
  s.anchor = s.done.length - 1
  s.open = s.done.length === 13
  const valid = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1e8, x)) : 0)
  s.springs.time = valid(v.springs?.time)
  s.springs.charge = s.done.length >= 5 ? 100 : Math.min(100, valid(v.springs?.charge))
  s.springs.exposure = s.done.length >= 12 ? 100 : Math.min(100, valid(v.springs?.exposure))
  g.elapsed = valid(v.elapsed)
  g.deaths = Number.isSafeInteger(v.deaths) && v.deaths > 0 ? v.deaths : 0
}
function mark(g, line, sound) {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = s.done.length === 13
  for (const p of g.players) p.safe = springPoint(g)
  g.say(line + ' ' + springHint(s), sound)
}
export function measure(g, p) {
  if (p.ascent || p.capacitor > 0 || !g.state.done.length) return
  const s = g.state,
    q = s.springs,
    d = along(p),
    x = lateral(p)
  p.capacitor = 1.5
  q.probe = { d, x, name: p.name, until: q.time + 5, degrees: temperature(d, x, s.nonce) }
  g.say(p.name + '　' + q.probe.degrees.toFixed(1) + ' °C', d >= 2690 ? 'grit' : 'water', p.id)
}
export function useSpring(g, p, o) {
  const s = g.state,
    q = s.springs,
    n = s.done.length
  const say = (txt, fx = 'gear') => g.say(txt, fx, p.id)
  if (p.ascent || p.out || p.down || !p.ready) return
  if (o.n === 2 && n >= 2 && along(p) < 21) {
    Object.assign(p, { gripX: p.x, gripY: p.baseY, gripZ: p.z, ascent: 5.2, vy: 0, lift: 0, gait: 0 })
    if (n === 2) mark(g, '绳子系好了，后面的人也能上来。', 'creak')
    return
  }
  if (n !== o.n) return
  switch (n) {
    case 0:
      return mark(g, '最后一页夹了张没洗完的底片。', 'page')
    case 1:
      if (!pool(along(p), lateral(p))) return say('往池子里面站一点。')
      return mark(g, '相纸上出现了两道瀑布。', 'splash')
    case 3:
      if (o.side !== springSide(s.nonce)) return say('壶底烫得拿不住。试试另一边。', 'hiss')
      return mark(g, '水温对上了。壶底有一行字，三十三度以上不能用。', 'metal')
    case 4:
      if (q.charge < 100) return say('沿白色的水纹走一段，等壶灌满。', 'water')
      return mark(g, '壶满了。水里漂来了一小截胶卷。', 'splash')
    case 5:
      if (Math.cos(p.yaw - angleAt(o.d)) < 0.71 || p.pitch < 0.18)
        return say('镜片里一片黑。往前上方的亮处抬一点。')
      if (p.light) return say('手电在镜片上反光。先关灯。')
      return mark(g, '镜片背面刻着一只倒扣的壶。', 'switch')
    case 6:
      if (steam(q.time) > 0.42) return say('热气顶开了壶盖。', 'hiss')
      return mark(g, '热气从对岸冒了出来，雾散开了。', 'hiss')
    case 7:
      return mark(g, '镜片上粘着细白的石粉。', 'gear')
    case 8:
      return mark(g, '绳子拴稳了。上面有台三脚架。', 'creak')
    case 9:
      if (p.pitch < 0.6 || Math.cos(p.yaw - angleAt(o.d)) < 0.58) return say('取景框里还没有天空。再往上抬。')
      return mark(g, '洗出来的照片里，天窗下站着拿相机的人。', 'switch')
    case 10:
      if (Math.cos(p.yaw) > -0.68) return say('照片拍的是身后。')
      return mark(g, '照片里的洞口不见了。', 'grit')
    case 11:
      if (!p.low) return say('把耳朵贴近石面。', 'grit')
      if (q.exposure < 100) return say('石面还在震。走在冷缝上，别踩发烫的地方。', 'grit')
      return mark(g, '震动停了。有人搁下了一只杯子。', 'clank')
    case 12:
      return mark(g, '杯子还是热的。桌子下面开始往外渗水。', 'water')
    case 13:
      if (s.open) g.evacuate(p)
  }
}
export function springTick(g, dt) {
  const s = g.state,
    q = s.springs,
    n = s.done.length
  q.time += dt
  let filling = false,
    quiet = false
  for (const p of g.players) {
    if (!p.ready || p.out || p.down || p.ascent) continue
    const d = along(p),
      x = lateral(p)
    if (pool(d, x)) {
      p.stamina = 1
      p.tired = false
    }
    if (p.lift || p.vy) continue
    if (n === 4 && d > 556 && d < 750 && temperature(d, x, s.nonce) <= 33) filling = true
    if (n === 11 && d > 2690 && d < 3100 && delta(d, x) < 3.6) quiet = true
  }
  // One shared canteen. More players can scout farther, never multiply elapsed time.
  if (filling) q.charge = Math.min(100, q.charge + dt * 9)
  if (quiet) q.exposure = Math.min(100, q.exposure + dt * 5)
}
