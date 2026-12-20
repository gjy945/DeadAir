import { films } from './films.js'
import {
  conduit,
  wind,
  garage,
  drive,
  strips,
  bind,
  manifold,
  vent,
  stage,
  direct,
  blackBox,
  soundOut,
} from './engineering.js'
import { diceFor, commandKeys } from './cases.js'
import { developer, reservoir, monitor, ledger, align, sluice, pace, inspect } from './clinic.js'

export function startWork(task, k, nonce, t = 0) {
  const { family, no } = task,
    r = diceFor(task, k, nonce)
  switch (family) {
    case 'grid':
      return conduit(no, r)
    case 'lot':
      return garage(no, r, k)
    case 'archive':
      return strips(no, r)
    case 'steam':
      return manifold(no, r)
    case 'stage':
      return stage(no, r)
    case 'sonar':
      return blackBox(no, r, k, t)
    case 'film':
      return developer(no, r)
    case 'lock':
      return reservoir(no, r, k)
    case 'ecg': {
      const a = monitor(no, r, k, t)
      if (task.idx === 4) {
        const target = films(nonce).bpm
        a.hz += target - a.bpm
        a.bpm = target
      }
      return a
    }
    case 'registry':
      return ledger(no, r, k)
  }
}
export function handleWork(task, a, key, t) {
  if (typeof key !== 'string' || !commandKeys.includes(key)) return
  switch (task.family) {
    case 'grid':
      return wind(a, key)
    case 'lot':
      return drive(a, key)
    case 'archive':
      return bind(a, key)
    case 'steam':
      return vent(a, key)
    case 'stage':
      return direct(a, key)
    case 'sonar':
      return soundOut(a, key, t)
    case 'film':
      return align(a, key)
    case 'lock':
      return sluice(a, key)
    case 'ecg':
      return pace(a, key, t)
    case 'registry':
      return inspect(a, key, task.no)
  }
}
export const outcomes = {
  incomplete: '请按编号经过全部瓷柱',
  fault: '操作有误，附近传来脚步',
  rate: '先把频率调到处方值',
  dry: '无法向这个水槽放水',
  water: '阀门闭合',
  ping: '已捕获',
  click: '',
  ok: '已完成',
  blocked: '被挡住了',
  reset: '已复位',
}
