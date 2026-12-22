import {
  sites,
  place,
  dist,
  coastHint,
  tide,
  shore,
  channel,
  pillar,
  sail,
  beaconOn,
  pattern,
  winding,
  strength,
  bearing,
  vessel,
  vessels,
  skyPoint,
} from '../public/coast.js'
import { sight } from '../public/levels.js'

export function initCoast(g) {
  g.map.openMask = 0
  g.state.coast = { time: 0, doors: 0, reply: [], reel: [], angle: 0, carrier: 0, freed: -1 }
}
export function coastPoint(g) {
  const i = g.state.done.length - 1
  if (i < 0) return g.map.spawn
  const a = sites[i]
  return place(a.x, a.z + ([2, 6, 10].includes(i) ? 0 : i === 3 ? 4 : 1.6))
}
export function restoreCoast(g, v) {
  if (
    !v?.continuous ||
    v.rev !== 4 ||
    v.level !== 23 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 12 ||
    v.done.some((a, i) => a !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    q = s.coast,
    c = v.coast || {},
    n = v.done.length
  s.done = v.done.slice()
  s.anchor = n - 1
  s.open = n === 12
  q.time = Number.isFinite(c.time) ? Math.max(0, Math.min(c.time, 1e8)) : 0
  q.doors = g.map.openMask = c.doors & ((1 << 2) | (1 << 6) | (1 << 10))
  q.angle = Number.isInteger(c.angle) ? c.angle & 7 : 0
  const read = (a) =>
    Array.isArray(a) && a.length < 3 && a.every((k) => k === 0 || k === 1) ? a.slice() : []
  if (n === 6) q.reply = read(c.reply)
  if (n === 9) q.reel = read(c.reel)
  if (n > 4) q.freed = Math.max(0, q.time - 60)
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isSafeInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
export function useCoast(g, p, o) {
  const s = g.state,
    q = s.coast,
    seed = s.nonce,
    n = s.done.length,
    k = o.k
  const hint = (m, fx = 'switch') => g.say(m, fx, p.id)
  if (o.action === 'door') {
    const bit = 1 << o.n
    if (
      q.doors & bit &&
      g.players.some((a) => !a.down && !a.out && Math.abs(o.x - a.x) < 1.37 && Math.abs(o.z - a.z) < 0.54)
    )
      return hint('门口还有人。')
    q.doors = g.map.openMask = q.doors ^ bit
    return g.say(q.doors & bit ? '门开了。' : '门关上了。', 'door')
  }
  if (o.n !== n) return
  if (n === 12) {
    if (s.open) g.evacuate(p)
    return
  }
  const holder = g.players.find((a) => a.id === q.carrier && a.ready && !a.out && !a.down)
  if (holder && holder !== p && dist(holder, p) > 12)
    return hint('海图在' + holder.name + '手里。靠近一点再交接。')
  q.carrier = p.id
  const mark = (msg, fx = 'switch') => {
    s.done.push(n + 1)
    s.anchor = n
    s.open = n === 11
    for (const a of g.players) a.safe = coastPoint(g)
    g.say(msg + ' ' + coastHint(s), fx)
  }
  const scope = (a) => {
    p.scopeUntil = q.time + 1.9
    return sight(p, a) > 0.994 && Math.abs(p.pitch) < 0.34
  }
  const tap = (seq, code, success) => {
    seq.push(k)
    if (seq.length < 3) return g.say('收到了，第 ' + seq.length + ' 下。', 'clank')
    const match = seq.every((k, i) => k === code[i])
    seq.length = 0
    if (!match) return g.say('次序不对，重新来。', 'hiss')
    mark(success, 'record')
  }
  switch (n) {
    case 0:
      return mark('海图上圈了两根石柱。', 'gear')
    case 1:
      if (!scope(pillar[0])) return hint('看海上那两根柱子。')
      if (Math.abs(p.x - pillar[0].x) > 1.86) return hint(p.x > pillar[0].x ? '往左挪一点。' : '往右挪一点。')
      return mark('两根石柱重合了。山坡上有台收音机。')
    case 2:
      if (k !== channel(seed)) return hint('这条频率上只有杂音。', 'hiss')
      return mark('“磁带在退潮湾。别等下一班船。”', 'voice')
    case 3:
      if (tide(q.time) >= -0.055) return hint('箱盖还没露出来。', 'surf')
      return mark('磁带缠上了渔网。', 'water')
    case 4:
      if (!p.low) return hint('蹲下，网绳在它的前鳍底下。')
      q.freed = q.time
      return mark('网松了。帆船上有人在打灯。', 'swish')
    case 5:
      if (!scope(sail)) return hint('把白帆放在镜头中间。')
      if (!beaconOn(q.time, seed)) return hint('等船灯亮。')
      return mark('对方在重复一段灯号。山顶也能看见。', 'clank')
    case 6:
      return tap(q.reply, pattern(seed), '回电收到了。林子里有一台发报机。')
    case 7:
      if (k !== bearing(seed)) return hint('风声太重。', 'air')
      return mark('“中继站……转到最清楚的方向。”', 'voice')
    case 8:
      if (!k) {
        q.angle = (q.angle + 1) % 8
        return g.say('信号 ' + strength(q, seed) + '/5。', 'metal')
      }
      if (strength(q, seed) !== 5) return hint('断断续续的，发不出去。', 'hiss')
      return mark('船上收到信号了。带盘在果园。', 'voice')
    case 9:
      return tap(q.reel, winding(seed), '磁带里喊的是「' + vessels[vessel(seed)] + '」。')
    case 10:
      if (k !== vessel(seed)) return hint('叫错了。没人应答。', 'hiss')
      return mark('“看瞭望坡下面。我开灯了。”', 'voice')
    case 11:
      if (!scope(skyPoint(bearing(seed)))) return hint('找船头有灯光的那一只。')
      return mark('船进湾了。拱廊里开始往外流水。', 'surf')
  }
}
export function coastTick(g, dt) {
  const q = g.state.coast
  q.time += dt
  for (const p of g.players) {
    if (!p.ready || p.down || p.out) continue
    const wet = p.z - shore(p.x)
    if (wet < -9 && !(p.undertow > q.time)) {
      p.undertow = q.time + 8
      g.say('脚下是暗流，往岸边走。', 'surf', p.id)
    }
  }
}
