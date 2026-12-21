import { relayOrder, streetHint, tower } from '../public/suburb.js'
import { len, point, sight, clear } from '../public/levels.js'
import { separation } from '../public/strata.js'
import { rememberTarget } from './search.mjs'

const live = (p) => p.ready && !p.down && !p.out
const station = (g, n) => g.map.items.find((o) => o.n === n)
function alarm(g, o) {
  for (const a of [g, ...g.echoes])
    if (a.enemy.active && a.enemy.mode !== 'hunt' && len(a.enemy, o) < 46) {
      const sound = o.kind ? { ...point(o.i, o.j), baseY: o.baseY || 0 } : o
      rememberTarget(a, sound, true)
      a.repath = 0
    }
}
function advance(g, p, o, sound) {
  const s = g.state
  if (relayOrder(s.nonce)[s.done.length] !== o.n) return
  s.done.push(o.n)
  s.anchor = o.id
  s.bearer = p.id
  s.open = o.n === 4
  const safe = { ...point(o.i, o.j), baseY: o.baseY || 0 }
  for (const q of g.players) q.safe = safe
  delete s.recording
  delete s.replyKey
  delete s.aerial
  g.say(streetHint(s), sound)
}
export function streetTick(g) {
  const s = g.state
  if (s.open) return
  const members = g.players.filter(live)
  if (!members.length) return
  // 电台随携带者移动。交接需要两人到场，掉线和团灭不会把流程锁死。
  if (s.done.length && !members.some((p) => p.id === s.bearer)) {
    s.bearer = members[0].id
    g.say(members[0].name + ' 接管了电台。', 'click')
  }
  const carrier = members.find((p) => p.id === s.bearer)
  if (carrier && s.done.at(-1) === 7 && !s.backLane) {
    const o = station(g, 7)
    if (carrier.x < o.x - 6.5 && Math.abs(carrier.z - (o.z + 1.18)) < 1.85) {
      s.backLane = true
      g.say('从后巷出来了。去东街录音。', 'ok')
    } else if (carrier.x > o.x + 6.5 && Math.abs(carrier.z - (o.z + 3.78)) < 2) {
      s.backLane = true
      alarm(g, carrier)
      g.say('正门的警铃响了，快离开！', 'alarm')
    }
  }
  if (s.recording) {
    const o = station(g, 8)
    if (
      members.some((q) => separation(q, o) < 6 && (q.light || q.gait > 1 || q.lift > 0)) ||
      [g, ...g.echoes].some((a) => a.enemy.active && separation(a.enemy, o) < 5)
    ) {
      delete s.recording
      g.say('录进了杂音。关掉手电，蹲下，再录一次。', 'lock')
    } else if (g.time >= s.recording.until) advance(g, carrier, o, 'tape')
  }
  if (s.replyKey?.until <= g.time) {
    const key = s.replyKey
    delete s.replyKey
    const o = station(g, tower(s.nonce))
    if (key.hits === key.count) advance(g, carrier, o, 'ok')
    else {
      alarm(g, o)
      g.say('回电次数不符。按 F 再听。', 'alarm')
    }
  }
}
export function tune(g, p, o) {
  const s = g.state
  if (o.kind === 'exit' && s.open) return false
  const expected = relayOrder(s.nonce)[s.done.length]
  const n = o.n
  const say = (text, sound = 'click') => g.say(text, sound, p.id)
  const carrier = g.players.find((q) => q.id === s.bearer && live(q))
  if (n === 5) {
    if (!(s.rattle?.end > g.time)) {
      s.rattle = { ...point(o.i, o.j), end: g.time + 12, tv: true }
      g.say('电视里传出了狗叫。', 'snort')
    }
    return true
  }
  if (n !== expected) {
    if (s.done.length === 1 && [2, 3].includes(n)) {
      alarm(g, p)
      g.say('电台尖叫了一声。对面那家才是。', 'alarm')
    } else say(streetHint(s))
    return true
  }
  if (carrier && p !== carrier && (separation(carrier, p) > 4 || !clear(g.map, carrier, p))) {
    say('电台在' + carrier.name + '手里，先碰头。')
    return true
  }
  if (n === 6) {
    const beam = g.players.some(
      (q) => live(q) && q.light && separation(q, o) < 6 && sight(q, o) > 0.94 && clear(g.map, q, o),
    )
    if (!beam) {
      say('镜头盖已经打开。用手电照着镜头，再按 F。')
      return true
    }
  }
  if (n === 8) {
    if (!s.recording) {
      s.recording = { until: g.time + 4 }
      g.say('录音开始，四秒内别出声。', 'tape')
    }
    return true
  }
  if (n === 9) {
    // 相邻两档分别有弱信号和强信号；中间档可以直接锁定。
    s.aerial = ((s.aerial || 0) + 1) % 7
    const delta = Math.abs(s.aerial - (2 + ((s.nonce >>> 8) % 5)))
    if (delta) {
      say(
        '天线 ' +
          (s.aerial + 1) +
          ' 档　' +
          (delta === 1 ? '能听见人声了。' : delta === 2 ? '有杂音。' : '没有信号。'),
        delta <= 2 ? 'noise' : 'click',
      )
      return true
    }
  }
  if (n === 10 || n === 11) {
    if (!s.replyKey) {
      s.replyKey = { at: g.time, count: 2 + ((s.nonce >>> 5) % 3), hits: 0, until: g.time + 8 }
      g.say('听完再按 F 回电，敲几声就按几下。', 'click')
    } else if (g.time >= s.replyKey.at + s.replyKey.count * 0.49 + 0.15 && g.time >= (s.replyKey.next || 0)) {
      s.replyKey.hits++
      s.replyKey.next = g.time + 0.18
      s.replyKey.until = g.time + 1.35
      g.say('回电　' + s.replyKey.hits, 'click')
    }
    return true
  }
  advance(g, p, o, n === 4 ? 'slam' : 'tape')
  if (n === 7) alarm(g, o)
  return true
}
