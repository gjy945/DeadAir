import { officeStart } from '../public/office.js'
import { takePlate, operateFilm, filmTick, restoreFilm } from './office.mjs'
import { initSewer, restoreSewer } from './sewer.mjs'
import { initSprings, restoreSprings } from './springs.mjs'
import { initGarden, restoreGarden } from './garden.mjs'
import { initKarst, restoreKarst } from './karst.mjs'
import { initDeep, restoreDeep } from './deep.mjs'
import { initIsland, restoreIsland } from './island.mjs'
import { initCoast, restoreCoast } from './coast.mjs'
import { initCourt, restoreCourt } from './court.mjs'
import { initAerie, restoreAerie } from './aerie.mjs'
import { initSummit, restoreSummit } from './summit.mjs'
import { initDesert, restoreDesert } from './desert.mjs'
import { initAirport, restoreAirport } from './airport.mjs'
import { initCity, restoreCity } from './city.mjs'
import { initTown, restoreTown } from './town.mjs'
import { initFarm, restoreFarm } from './harvest.mjs'
import { restoreRoad } from './highway.mjs'
import { startRoad } from '../public/highway.js'
import { spiralUse, spiralTick, prepareTide } from './spiral.mjs'
import { tune, streetTick } from './suburb.mjs'
import { relayOrder } from '../public/suburb.js'
import { len, sight, clear } from '../public/levels.js'
import { freightTick, workPanel, consignment, restoreFreight } from './freight.mjs'
import { freightReady, finishLine, freightStatus } from '../public/freight.js'
import { sideHint } from '../public/nightshift.js'
import { rememberTarget } from './search.mjs'

const pairs = [
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 3],
  [2, 4],
  [3, 4],
]
export function initShift(g) {
  if (g.map.l.sewer) return initSewer(g)
  if (g.map.l.springs) return initSprings(g)
  if (g.map.l.garden) return initGarden(g)
  if (g.map.l.karst) return initKarst(g)
  if (g.map.l.deep) return initDeep(g)
  if (g.map.l.island) return initIsland(g)
  if (g.map.l.coast) return initCoast(g)
  if (g.map.l.court) return initCourt(g)
  if (g.map.l.aerie) return initAerie(g)
  if (g.map.l.summit) return initSummit(g)
  if (g.map.l.desert) return initDesert(g)
  if (g.map.l.airport) return initAirport(g)
  if (g.map.l.city) return initCity(g)
  if (g.map.l.town) return initTown(g)
  if (g.map.l.farmland) return initFarm(g)
  if (g.map.l.highway) g.state.road = startRoad()
  const s = g.state
  if (g.map.episode === 10)
    Object.assign(s, { freight: consignment(), cells: 0, empty: 1 + (s.nonce % 3), nextCut: 43 })
  if (g.map.shaft) prepareTide(g)
  if (g.map.episode === 11) Object.assign(s, { opaque: pairs[s.nonce % 6], film: officeStart() })
}
// A second way to handle each shift without forcing the group to split up.
function assistShift(g, dt) {
  const { state: s, map } = g
  if (s.open || !g.crossroads) return
  const players = g.players.filter((p) => p.ready && !p.out && !p.down && p.hidden == null)
  for (const p of g.players) if (!players.includes(p)) delete p.inspection
  if (map.episode === 10) {
    if (s.freight.distance < finishLine || !s.blackout || !s.done.includes(4) || !s.done.includes(5)) return
    const covered = [4, 5].every((n) => {
      const lamp = map.items.find((o) => o.n === n)
      return players.some((p) => len(p, lamp) < 3 && clear(map, p, lamp))
    })
    if (covered) {
      s.open = true
      g.say('两盏应急灯同时接地，北门已解锁。', 'unlock')
    }
    return
  }
  if (map.episode !== 11) return
  // Aim a real flashlight at a dark window from across the aisle to read its seal.
  for (const p of players) {
    const glass =
      p.light &&
      !p.gait &&
      map.items.find(
        (o) =>
          s.opaque.includes(o.n) &&
          !s.done.includes(o.n) &&
          len(p, o) > 2.3 &&
          len(p, o) < 9 &&
          sight(p, o) > 0.982 &&
          Math.abs(p.pitch) < 0.3 &&
          clear(map, p, o),
      )
    if (!glass) {
      delete p.inspection
      continue
    }
    if (p.inspection?.id !== glass.id) p.inspection = { id: glass.id, progress: 0 }
    p.inspection.progress += dt / 1.4
    if (p.inspection.progress >= 1) {
      delete p.inspection
      s.done.push(glass.n)
      g.say(p.name + ' 照出了' + glass.label + '的验收章。' + sideHint(map, s), 'tape')
    }
  }
}
export function tickShift(g, dt) {
  if (g.map.shaft) return spiralTick(g, dt)
  if (g.map.episode === 12) return streetTick(g)
  if (g.map.episode === 11) filmTick(g, dt)
  assistShift(g, dt)
  const s = g.state,
    t = g.time
  if (g.map.episode !== 10 || s.open) return
  freightTick(g, dt)
  if (t >= s.nextCut) {
    cutPower(g)
  } else if (t >= s.nextCut - 5 && s.warned !== s.nextCut) {
    s.warned = s.nextCut
    s.warning = 2
    g.say('五秒后切断市电。', 'creak')
  }
}

function cutPower(g, operator) {
  const s = g.state
  s.blackout = 12
  s.nextCut = g.time + 46
  s.empty = (s.empty % 3) + 1
  const ready = s.done.includes(4) && s.done.includes(5)
  const source = operator ? operator.name + ' 拉掉了总闸。' : '停电了。'
  g.say(
    source +
      (ready ? (s.freight.distance >= finishLine ? '北门能拉开了！' : '吊轨切到备用电。') : '货箱换位了。'),
    'slam',
  )
}
function disturb(g, p) {
  for (const a of [g, ...g.echoes]) {
    if (
      a.enemy.active &&
      a.enemy.mode !== 'hunt' &&
      ((g.map.episode !== 10 && g.map.episode !== 11) || len(a.enemy, p) < 42)
    ) {
      rememberTarget(a, p, true)
      a.repath = 0
    }
  }
}
export function useShift(g, p, o) {
  if (g.map.shaft) return spiralUse(g, p, o)
  if (g.map.episode === 12) return tune(g, p, o)
  const { map, state: s } = g,
    n = o.n
  const hint = () => g.say((s.freight && freightStatus(s, p)) || sideHint(map, s), 'click', p.id)
  if (o.kind === 'film') return operateFilm(g, p, o)
  if (o.kind === 'freight') return workPanel(g, p, o)
  if (o.kind === 'isolator') {
    if (s.open || s.blackout > 0) return true
    cutPower(g, p)
    disturb(g, p)
    return true
  }
  if (o.kind === 'exit') {
    if (s.open) return false
    if (
      map.episode === 10 &&
      s.freight.distance >= finishLine &&
      s.done.includes(4) &&
      s.done.includes(5) &&
      s.blackout > 0
    ) {
      s.open = true
      g.say('北门已拉开，按 F 离开。', 'unlock')
    } else hint()
    return true
  }
  if (s.open || s.done.includes(n)) {
    hint()
    return true
  }
  if (map.episode === 10) {
    if (n <= 3) {
      if (s.blackout > 0 || s.empty === n || s.done.filter((i) => i <= 3).length === 2) {
        hint()
        return true
      }
      s.cells++
    } else {
      if (!s.cells) {
        hint()
        return true
      }
      s.cells--
    }
    s.done.push(n)
    if (freightReady(s)) {
      g.say('东侧吊轨通电了。去东灯旁，跟着吊箱的黄灯走。', 'unlock')
      return true
    }
    disturb(g, p)
    g.say(p.name + (n <= 3 ? ' 拆出了电芯。' : ' 接通了应急灯。') + sideHint(map, s), 'ok')
  } else if (n === 5) {
    if (s.done.length !== 2) {
      hint()
      return true
    }
    s.done.push(n)
    takePlate(g, p, o)
    disturb(g, p)
  } else if (s.opaque.includes(n)) {
    s.done.push(n)
    g.say(p.name + ' 取下了验收单。' + sideHint(map, s), 'tape')
  } else {
    s.warning = 3
    disturb(g, p)
    g.say('玻璃外传来了敲击声。它听到你了！', 'glass')
  }
  return true
}

// 只有连续旅程会在仓库、办公室落盘。电芯和窗口状态从已完成设备重算。
export function restoreShift(g, save) {
  if (g.map.l.sewer) return restoreSewer(g, save)
  if (g.map.l.springs) return restoreSprings(g, save)
  if (g.map.l.garden) return restoreGarden(g, save)
  if (g.map.l.karst) return restoreKarst(g, save)
  if (g.map.l.deep) return restoreDeep(g, save)
  if (g.map.l.island) return restoreIsland(g, save)
  if (g.map.l.coast) return restoreCoast(g, save)
  if (g.map.l.court) return restoreCourt(g, save)
  if (g.map.l.aerie) return restoreAerie(g, save)
  if (g.map.l.summit) return restoreSummit(g, save)
  if (g.map.l.desert) return restoreDesert(g, save)
  if (g.map.l.airport) return restoreAirport(g, save)
  if (g.map.l.city) return restoreCity(g, save)
  if (g.map.l.town) return restoreTown(g, save)
  if (g.map.l.farmland) return restoreFarm(g, save)
  if (g.map.l.highway) return restoreRoad(g, save)
  if (!save?.continuous || save.level !== g.map.episode || save.rev !== 4 || !save.shift) return
  const { nonce, done, shift } = save
  if (
    !Number.isInteger(nonce) ||
    nonce < 0 ||
    nonce > 0xffffffff ||
    !Array.isArray(done) ||
    done.length > (g.map.shaft ? 7 : save.level === 12 ? 8 : 5) ||
    done.some((n) => !Number.isInteger(n) || n < 1 || n > (g.map.shaft ? 7 : save.level === 12 ? 11 : 5)) ||
    new Set(done).size !== done.length
  )
    return
  const s = g.state
  if (g.map.shaft) {
    g.reseed(nonce)
    s.open = done.length === 7
    if (done.includes(3)) s.flow = 7
    if (done.length) s.anchor = g.map.items.find((o) => o.n === done.at(-1)).id
  } else if (save.level === 12) {
    const order = relayOrder(nonce)
    if (done.some((n, i) => n !== order[i])) return
    g.reseed(nonce)
    s.open = done.length === order.length
    if (done.length) s.anchor = g.map.items.find((o) => o.n === done.at(-1)).id
  } else if (save.level === 10) {
    let cells = 0,
      crates = 0
    for (const n of done) {
      if (n <= 3) {
        cells++
        crates++
      } else if (--cells < 0) return
    }
    if (crates > 2 || ![1, 2, 3].includes(shift.empty)) return
    g.reseed(nonce)
    s.empty = shift.empty
    s.cells = cells
    s.done = [...done]
    restoreFreight(s, shift)
    if (Number.isFinite(shift.cut)) s.nextCut = Math.max(0.1, Math.min(46, shift.cut))
    if (Number.isFinite(shift.blackout)) s.blackout = Math.max(0, Math.min(12, shift.blackout))
  } else {
    const opaque = pairs[nonce % pairs.length]
    if (done.some((n, i) => (n === 5 ? i !== 2 : !opaque.includes(n)))) return
    g.reseed(nonce)
    restoreFilm(g, shift, done)
  }
  s.done = [...done]
  if (Number.isFinite(save.elapsed)) g.elapsed = Math.max(0, Math.min(1e8, save.elapsed))
  if (Number.isInteger(save.deaths)) g.deaths = Math.max(0, Math.min(99999, save.deaths))
}