import { boxName } from './harvest.js'
import { floorNumber } from './spiral.js'
import { len } from './levels.js'
import { esc } from './text.js'

// 录像画面只留两行。箭头是相对镜头的方位，不透露未标记的怪物位置。
export function bearing(p, q) {
  const yaw = Math.atan2(q.x - p.x, p.z - q.z) + p.yaw
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round((yaw * 4) / Math.PI) % 8) + 8) % 8]
}
export function crewCues(map, p, state) {
  const mates = state.players.filter((q) => q.ready && !q.out && q.id !== p.id)
  const lines = []
  const line = (kind, text) => lines.push('<span class="transmission ' + kind + '">' + text + '</span>')
  const name = (q) => esc(q?.name || '')
  const direction = (q) =>
    map.shaft && floorNumber(q) !== floorNumber(p)
      ? 'B' + String(floorNumber(q)).padStart(2, '0')
      : bearing(p, q) + ' ' + Math.round(len(p, q)) + ' m'
  if (state.s.farm?.carrier && mates.length) {
    const holder = state.players.find((q) => q.id === state.s.farm.carrier)
    if (holder)
      line(
        'radio',
        boxName(state.s) + '　' + (holder.id === p.id ? '随身' : name(holder) + ' ' + direction(holder)),
      )
  }
  if (map.episode === 12 && !state.s.open && state.s.bearer && mates.length) {
    const operator = state.players.find((q) => q.id === state.s.bearer)
    if (operator)
      line('radio', operator.id === p.id ? '你带着电台' : '电台　' + name(operator) + ' ' + direction(operator))
  }
  const fallen = (state.s?.remains || [])
    .filter((q) => state.t - q.at < 10 || (len(p, q) < 12 && state.s.drops.some((a) => a.owner === q.id)))
    .sort((a, b) => len(p, a) - len(p, b))
  if (fallen.length && !p.out) {
    const q = fallen[0]
    line(
      'urgent',
      name(q) + ' 遇难　' + direction(q) + (state.s.drops.some((a) => a.owner === q.id) ? '　有遗物' : ''),
    )
  }
  const actors = [state.enemy, ...(state.echoes || [])].filter((e) => e?.active)
  const recent = state.players
    .filter((q) => q.knock && state.t - q.knock.at < 2.2 && (q.id === p.id || q.knock.drew))
    .sort((a, b) => b.knock.at - a.knock.at)[0]
  if (recent) {
    line(
      'assist',
      (recent.id === p.id ? '你' : name(recent)) + (recent.knock.drew ? '引开了追兵' : '敲响了机壳'),
    )
  }
  if (!state.solo && map.idx === 8) {
    const held = actors.find((e) => e.intent === 'curtain' && e.watcher)
    if (held)
      line(
        'assist',
        (held.watcher === p.id ? '你' : name(state.players.find((q) => q.id === held.watcher))) +
          '盯住了白面具',
      )
    else if (actors.some((e) => e.intent === 'curtain')) line('urgent', '接力！看住白面具')
  }
  if (map.idx === 1) {
    const dog = actors
      .filter((e) => e.fear && state.t - e.glareAt <= 4.2)
      .sort((a, b) => b.glareAt - a.glareAt)[0]
    if (dog) line('assist', '猎犬退缩　' + dog.fear + ' / 3　再照' + (3 - dog.fear) + '次')
  }
  const ping = state.s.pings.at(-1)
  if (ping)
    line(
      ping.danger ? 'urgent' : '',
      (ping.danger ? '! ' : '◇ ') +
        name(state.players.find((q) => q.id === ping.id)) +
        (ping.label ? ' ' + esc(ping.label.slice(0, 10)) : '') +
        '　' +
        direction(ping),
    )
  const chased = mates.filter((q) => q.chased && !q.down).sort((a, b) => len(a, p) - len(b, p))
  if (chased.length) {
    const q = chased[0]
    const draw = !p.down && p.hidden == null && !p.immune && ![5, 7, 8].includes(map.idx) && !p.chased
    line(
      '',
      name(q) +
        ' 被追　' +
        direction(q) +
        (draw ? (p.knockUntil > state.t ? '　X ' + Math.ceil(p.knockUntil - state.t) + 's' : '　X 引开') : ''),
    )
  }
  return lines.slice(0, 2).join('')
}
