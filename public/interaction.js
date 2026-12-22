import { sewerFocus } from './sewer.js'
import { springFocus } from './springs.js'
import { gardenFocus } from './garden.js'
import { karstFocus } from './karst.js'
import { deepFocus } from './deep.js'
import { islandFocus } from './island.js'
import { coastFocus } from './coast.js'
import { courtFocus } from './court.js'
import { aerieFocus } from './aerie.js'
import { summitFocus } from './summit.js'
import { desertFocus } from './desert.js'
import { airportFocus } from './airport.js'
import { cityFocus } from './city.js'
import { townFocus } from './town.js'
import { fieldFocus } from './harvest.js'
import { roadFocus } from './highway.js'
import { near, clear, sight } from './levels.js'
import { focusItem } from './supplies.js'
import { shortcut } from './escape.js'

// 显示提示、按键取样和房主校验使用同一套优先级。网络上只传对象标识，不传位置。
export function focusUse(map, p, s) {
  if (p.down || p.out) return
  if (map.l.highway && !s.road?.parked) return roadFocus(s, p)
  if (map.l.sewer) return sewerFocus(map,p,s,sight)
  if (map.l.springs) return springFocus(map,p,s,sight)
  if (map.l.garden) return gardenFocus(map,p,s,sight)
  if (map.l.karst) return karstFocus(map,p,s,sight)
  if (map.l.deep) return deepFocus(map,p,s,sight)
  if (map.l.island) return islandFocus(map, p, s, sight)
  if (map.l.coast) return coastFocus(map, p, s, sight)
  if (map.l.court) return courtFocus(map, p, s, sight)
  if (map.l.aerie) return aerieFocus(map, p, s, sight)
  if (map.l.summit) return summitFocus(map, p, s, sight)
  if (map.l.desert) return desertFocus(map, p, s, sight)
  if (map.l.airport) return airportFocus(map, p, s, sight)
  if (map.l.city) return cityFocus(map, p, s, sight)
  if (map.l.town) return townFocus(map, p, s, sight)
  if (map.l.farmland) return fieldFocus(map, p, s, near, clear, sight)
  const o = near(map, p)
  if (o) {
    const boarding = o.kind === 'motor' && o.slot === 3 && s.repair === 3
    const mode = p.hidden != null ? 'leave' : boarding || shortcut(map, s, o) ? 'exit' : 'use'
    return { o, target: mode + '/' + o.id }
  }
  const feature = map.features.interact(p)
  if (!feature) return
  // 射线止于门扇前，避免闭门挡掉自己的交互射线。
  const dx = feature.x - p.x,
    dz = feature.z - p.z
  const t = Math.max(0, 1 - 0.16 / Math.max(0.001, Math.hypot(dx, dz)))
  if (!clear(map, p, { x: p.x + dx * t, z: p.z + dz * t })) return
  const mode = feature.kind === 'ward' ? (s.doors.includes(feature.number) ? 'close' : 'open') : 'feature'
  return { feature, target: mode + '/' + feature.id }
}
export function focusAction(map, p, s) {
  if (p.pinned || (map.l.highway && !s.road?.parked)) return focusUse(map, p, s)
  const item = focusItem(map, p, s)
  return item ? { item, target: 'pick/' + item.id } : focusUse(map, p, s)
}
export function reachGesture(map, p, focus, at) {
  const { o, item } = focus
  const type = map.zones[o?.sector]?.task.type
  const quick = ['knock', 'tide', 'bleach'].includes(type)
  const phone = o?.kind === 'phone' || type === 'ring'
  return {
    kind: item ? 'pick' : phone ? 'phone' : 'use',
    duration: item ? 0.62 : phone ? 0.74 : quick ? 0.25 : 0.46,
    contact: quick ? 0.38 : 0.54,
    held: p.bag[p.slot],
    at,
  }
}
