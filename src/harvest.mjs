import {
  boxName,
  cardinal,
  fieldHint,
  positionAt,
  stepAt,
  takeAt,
  windDirection,
  windSpeed,
} from '../public/harvest.js'
import { clear, len, sight } from '../public/levels.js'

export function initFarm(g) {
  g.map.fieldState = g.state.farm = {
    carrier: 0,
    shed: false,
    barn: false,
    vane: windDirection(g.state.nonce) === 0 ? 1 : 0,
    dry: 0,
  }
}
export function farmTick(g) {
  const s = g.state,
    f = s.farm
  const carrier = g.players.find((q) => q.id === f.carrier && !q.out)
  if (carrier) {
    f.x = carrier.x
    f.z = carrier.z
  } else if (f.carrier) {
    f.carrier = 0
    f.dry = 0
    g.say(boxName(s) + '留在了上一个取件点。', 'tape')
  }
  if (f.release && g.time >= f.release) {
    f.barn = true
    delete f.release
    g.say('谷仓的水退了，门闩浮起来了。', 'water')
  }
  if (f.dry && g.time >= f.dry && s.done.length === 5) {
    f.dry = 0
    complete(g, 6, '胶片干了。只有画面，没声音。', 'tape')
  }
}
function complete(g, n, feedback, sound) {
  const s = g.state
  s.done.push(n)
  s.anchor = takeAt(s, n) - 1
  if (n === 8) {
    s.open = true
    s.farm.carrier = 0
  }
  g.say(feedback + ' ' + fieldHint(s), sound)
}
function give(s, p) {
  const f = s.farm
  f.carrier = p.id
  f.x = p.x
  f.z = p.z
}
export function useFarm(g, p, o) {
  const s = g.state,
    f = s.farm,
    stage = s.done.length,
    n = o.n
  const say = (v, fx = 'click') => g.say(v, fx, p.id)
  if (o.kind === 'handoff') {
    const owner = g.players.find((q) => q.id === f.carrier)
    if (
      !owner ||
      owner === p ||
      owner.out ||
      len(p, owner) > 2.1 ||
      sight(p, owner) < 0.6 ||
      !clear(g.map, p, owner)
    )
      return
    give(s, p)
    g.say(p.name + '接过了' + boxName(s) + '。', 'gear')
    return
  }
  if (n === 9 && s.open) return g.evacuate(p)
  if (n === 10 && !f.shed) {
    f.shed = true
    g.say('农具房的门开了。', 'door')
    return
  }
  if (!f.carrier && stage > 0 && stage < 8 && n === takeAt(s, stage)) {
    give(s, p)
    return g.say(p.name + '取回了' + boxName(s) + '。', 'gear')
  }
  if (stepAt(n) !== stage + 1 || n === 9) return say(fieldHint(s))
  const carrier = g.players.find((q) => q.id === f.carrier)
  if (stage && (!carrier || len(o, carrier) > 4 || !clear(g.map, carrier, o)))
    return say(
      carrier
        ? boxName(s) + '在' + carrier.name + '手上，得带到这儿来。'
        : boxName(s) + '还在' + positionAt(s, stage).name + '。',
    )
  if (n === 1) {
    give(s, p)
    return complete(g, 1, '找到了工具包。', 'gear')
  }
  if (n === 2 && f.shed) return complete(g, 2, '皮带还好。', 'gear')
  if (n === 3) {
    f.vane = (f.vane + 1) % 4
    if (f.vane !== windDirection(s.nonce))
      return g.say('尾翼朝' + cardinal[f.vane] + '，叶轮转不动。', 'creak')
    return complete(g, 3, '泵开始抽水了。', 'motor')
  }
  if (n === 4 || n === 11) {
    if (n !== takeAt(s, 4)) return g.say('水在往回灌。旁边的浮标更低。', 'water')
    f.release = g.time + 9
    return complete(g, 4, '排水渠通了。', 'water')
  }
  if (n === 5 && f.barn) return complete(g, 5, '拿到片盒了。', 'water')
  if (n === 6) {
    if (f.dry) return say('还有 ' + Math.max(1, Math.ceil(f.dry - g.time)) + ' 秒收完。')
    if (windSpeed(g.time) > 0.48) return say('胶片被吹脱了，等风小一点。', 'swish')
    f.dry = g.time + 7
    return g.say('风口夹住了胶片。', 'mech')
  }
  if ([7, 12, 13].includes(n)) {
    if (n !== takeAt(s, 7)) return say('这盘里全是风声。', 'hiss')
    return complete(g, 7, '声画对上了。', 'tape')
  }
  if (n === 8) return complete(g, 8, '放映机转起来了。', 'mech')
}
export function restoreFarm(g, v) {
  if (
    !v?.continuous ||
    v.rev !== 4 ||
    v.level !== g.map.episode ||
    !Array.isArray(v.done) ||
    v.done.length > 8 ||
    v.done.some((n, i) => n !== i + 1) ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 4294967295 ||
    !v.farm
  )
    return
  const count = v.done.length
  g.reseed(v.nonce)
  const s = g.state
  s.done = v.done.slice()
  s.open = count === 8
  s.farm.shed = count >= 2 || v.farm.shed === true
  s.farm.barn = count >= 4
  s.farm.vane =
    count >= 3
      ? windDirection(s.nonce)
      : [0, 1, 2, 3].includes(v.farm.vane) && v.farm.vane !== windDirection(s.nonce)
        ? v.farm.vane
        : s.farm.vane
  if (count) s.anchor = takeAt(s, count) - 1
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
