import { startBench } from './pace.mjs'
import { startWork, handleWork } from '../public/workbench.js'
import { commandKeys } from '../public/cases.js'
// 服务端在通过距离、朝向和设备 ID 检查后才接受一次实体输入。所有队员共享动作结果。
export function operate(g, p, o, key) {
  const { state: s, time: t } = g,
    k = o.site,
    task = g.map.zones[o.sector].task
  const work = (s.field.work ??= {})
  if (key === undefined) {
    startBench(g, p, o)
    work[k] ??= startWork(task, k, s.nonce, t)
    g.panel(p, o, 'bench')
    return false
  }
  if (!work[k] || typeof key !== 'string' || !commandKeys.includes(key)) return false
  if (key === 'reset') work[k] = startWork(task, k, s.nonce, t)
  const device = work[k],
    response = key === 'reset' ? 'reset' : handleWork(task, device, key, t)
  if (!response) return false
  if (response === 'ok') {
    delete work[k]
    g.say('', 'ok')
    return true
  }
  device.feedback = response
  device.acted = t
  if (response === 'fault') {
    g.alert = Math.max(g.alert, 2.45)
    g.say('', 'lock', p.id)
  } else
    g.say(
      '',
      {
        gear: 'gear',
        metal: 'metal',
        paper: 'tape',
        step: 'step',
        incomplete: 'lock',
        water: 'water',
        dry: 'lock',
        rate: 'lock',
        ping: 'ping',
        blocked: 'wood',
        reset: 'gear',
      }[response] || 'click',
      p.id,
    )
  return false
}
