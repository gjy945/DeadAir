import { clear, len } from '../public/levels.js'
import {
  officeStart,
  departments,
  filmHint,
  liveWire,
  fileSlot,
  glare,
  shattering,
} from '../public/office.js'
import { mechanism } from './search.mjs'

const live = (p) => p?.ready && !p.out && !p.down
function checkpoint(g, site) {
  return g.map.items.find((o) =>
    site === 0 ? o.s === '5' : o.kind === 'film' && o.site === site - 1 && o.slot === 0,
  )
}
export function restoreFilm(g, shift, done) {
  const s = g.state,
    f = s.film
  if (!done.includes(5)) return
  // Before the negative was introduced, closing the blinds unlocked the exit.
  if (!Object.hasOwn(shift, 'film')) {
    if (shift.open === true) {
      s.open = true
      f.site = departments.length
      s.anchor = g.map.exit.id
    }
    return
  }
  const v = shift.film
  const site = Number.isInteger(v?.site) && v.site >= 0 && v.site <= departments.length ? v.site : 0
  f.site = site
  f.shade = v?.shade === true
  s.open = site === departments.length
  s.anchor = checkpoint(g, site).id
}
export function takePlate(g, p, o) {
  const s = g.state
  s.film = { ...officeStart(), site: 0, holder: p.id }
  s.anchor = o.id
  g.say('百叶落下了。带片盒去西边的底片登记处，按 Tab 看图。', 'unlock')
}
const partner = (g, p) =>
  g.players.find((q) => q !== p && live(q) && q.hidden == null && len(q, p) < 3 && clear(g.map, q, p))
export function filmTick(g, dt) {
  const s = g.state,
    f = s.film
  if (!f || f.site < 0 || s.open) return
  let holder = g.players.find((q) => q.id === f.holder)
  if (!live(holder)) {
    const next = holder && partner(g, holder)
    if (next) {
      f.holder = next.id
      g.say(next.name + ' 接住了片盒。', 'gear')
      holder = next
    } else {
      if (f.holder) {
        f.holder = 0
        f.step = f.stamp = 0
        g.say(filmHint(s), 'lock')
      }
      const anchor = g.map.items[s.anchor]
      const who = g.players.find(
        (q) => live(q) && q.hidden == null && len(q, anchor) < 3.5 && clear(g.map, q, anchor),
      )
      if (who) {
        f.holder = who.id
        g.say(who.name + ' 拿回了片盒。' + filmHint(s), 'gear')
      }
      return
    }
  }
  if (f.site === 3 && !f.shade && holder.hidden == null) {
    const exposed = glare(holder) && (!holder.low || holder.light)
    f.leak = Math.min(1, Math.max(0, (f.leak || 0) + (exposed ? 1 : -0.65) * dt))
    if (f.leak >= 1 && g.time >= (f.lastLeak || 0)) {
      f.lastLeak = g.time + 6
      s.warning = 2
      mechanism(g, holder, holder)
      g.say('遮光袋漏光了，卷片声会招来东西。蹲下，关灯！', 'motor')
    }
  }
}
export function operateFilm(g, p, o) {
  const s = g.state,
    f = s.film
  const tell = (line, sfx = 'click') => g.say(line, sfx, p.id)
  const noise = (line, sfx = 'glass') => {
    mechanism(g, p, o)
    s.warning = 2
    g.say(line, sfx)
  }
  if (s.open || f.site < 0) {
    tell(filmHint(s))
    return true
  }
  if (o.task === 'shade') {
    if (!f.shade) {
      f.shade = true
      g.say('走廊百叶已放下。北边可以直走了。', 'creak')
    } else tell('百叶已放下。')
    return true
  }
  if (o.task === 'call') {
    if (f.call > g.time) tell('广播还在响。')
    else {
      f.call = g.time + 17
      mechanism(g, p, o)
      g.say('值班室开始试音。趁现在带着片盒走。', 'noise')
    }
    return true
  }
  if (!f.holder && o.id === s.anchor) {
    f.holder = p.id
    g.say(p.name + ' 取回了片盒。', 'gear')
    return true
  }
  if (o.site !== f.site) {
    tell(filmHint(s))
    return true
  }
  const holder = g.players.find((q) => q.id === f.holder)
  if (!live(holder) || holder.hidden != null || len(holder, o) > 3.2 || !clear(g.map, holder, o)) {
    tell('片盒要带到设备旁。', 'lock')
    return true
  }
  // The teammate who actually handles the plate takes it from here. Each
  // successful sub-action may be done by a different player standing beside it.
  if (g.lastFilmPress?.dock === o.id && g.time - g.lastFilmPress.at < 0.35) return true
  g.lastFilmPress = { dock: o.id, at: g.time }
  const { slot } = o
  const advance = (line, sound = 'gear') => {
    f.site++
    f.step = f.stamp = 0
    f.holder = p.id
    s.anchor = o.id
    if (f.site === departments.length) s.open = true
    g.say(line, sound)
  }
  switch (o.task) {
    case 'glass':
      advance('底片登记已盖章。带着片盒去负片库，别忘了倒影里的柜号。', 'tape')
      break
    case 'files':
      if (slot !== fileSlot(s.nonce)) noise('空柜！里面有东西在挠。', 'metal')
      else advance('原片到手。拿去西北角的装片室。')
      break
    case 'load':
      if (g.players.some((q) => live(q) && q.light && len(q, o) < 5 && clear(g.map, q, o)))
        tell('手电照进了暗袋。先关灯。', 'lock')
      else if (!slot) {
        f.holder = p.id
        f.step = 1
        g.say('暗袋拉开了。蹲下，把底片送进右边的装片槽。', 'tape')
      } else if (!f.step || !p.low) tell('先拉开暗袋，蹲下装片。', 'lock')
      else advance('装好了。送到洗印间，沿途避开漏光。')
      break
    case 'wash':
      if (slot !== [1, 0, 2][f.step]) {
        f.step = 0
        noise('照片糊了。换张相纸，从显影液开始。', 'water')
      } else if (++f.step === 3) advance('照片里有部电话，听筒还挂着。去总机室听听。', 'water')
      else {
        f.holder = p.id
        g.say(f.step === 1 ? '人影出来了。用清水冲一下。' : '水清了，可以定影了。', 'water')
      }
      break
    case 'radio':
      if (slot !== liveWire(s.nonce)) noise('只有杂音。旁边还有两条线。', 'noise')
      else advance('接通了。对面一直在倒带。去录音科找那盘磁带。', 'voice')
      break
    case 'reel':
      if (!f.step) {
        f.holder = p.id
        f.stamp = g.time
        f.step = 1
        g.say('磁带在转。听到玻璃碎的时候按停。', 'click')
      } else if (shattering(g.time, f.stamp)) advance('玻璃碎了，底下还压着一张相纸。去留影室套印。', 'lock')
      else {
        f.step = 0
        tell('这一段没录到。按 F 重放。', 'lock')
      }
      break
    case 'screen':
      if (!p.low || p.x - o.x > -0.28 || p.x - o.x < -0.96)
        tell('取景框在左下。蹲下，往镜子左边挪一点。', 'lock')
      else {
        advance('登机牌印出来了！去东北角的廊桥。', 'unlock')
        mechanism(g, p, o)
        s.blackout = 9
      }
      break
    case 'departure':
      advance('北门开了！从右边上廊桥，向西跑！', 'unlock')
      break
  }
  return true
}
