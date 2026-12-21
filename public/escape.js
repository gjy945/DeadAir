// A second route through the existing public buildings. Numbers refer to the
// printed plan, never to client-supplied coordinates or a second map.
export const escapes = [
  { name: '占线', exit: 'G', steps: ['红电话还在响。', '值班电梯接到了回拨线路。'] },
  { name: '跨接', exit: '3', steps: ['两边的熔芯座都能接应急电。', '另一边的熔芯座缺一道电脉冲。'] },
  {
    name: '平水',
    exit: 'G',
    steps: ['8 bar 的表底在冒泡。', '气泡移到了 5 bar 的阀脚。', '只剩 2 bar 那边还有水声。'],
  },
  { name: '末班车', exit: 'D', steps: ['甲区缴费机旁有敲击声。', '车往丙区去了。'] },
  { name: '查房', exit: 'G', steps: ['查房从 11 床开始。', '17 床的呼叫灯亮了。'] },
  { name: '消磁', exit: '3', steps: ['遗失的录音带怕光。', '原声已录下，录音机还在转。'] },
  { name: '蒸汽盲区', exit: 'G', steps: ['一号继电器下方有泄压阀。', '三号继电器的压力降了。'] },
  { name: '空房', exit: '3', steps: ['301 里面有人敲门。', '有人出门了，脚步声越来越近。'] },
  { name: '谢幕', exit: '2', steps: ['舞台的报时器还通着电。', '追光灯从舞台扫向放映室。'] },
  { name: '盲听', exit: 'G', steps: ['1990 的回声太响。', '1998 的信号断了。', '2006 的回声盖住了人声。'] },
]
export function escapeHint(map, s) {
  const r = s.escape,
    route = escapes[map.episode]
  if (!r || !route) return ''
  const exit = map.items.find((o) => o.s === route.exit)
  return route.steps[r.step] ?? exit.label + '可以撤离了。'
}
export function shortcut(map, s, o) {
  const route = escapes[map.episode]
  return !!route && s.escape?.step === route.steps.length && o?.s === route.exit
}
export function cycle(idx, t) {
  return idx === 4 ? t % 8 >= 5 : idx === 6 ? t % 9 >= 5 : idx === 8 ? t % 6 >= 4 : false
}
export function escapeCue(map, s, t) {
  const r = s.escape
  if (!r || r.step === escapes[map.episode].steps.length) return ''
  if (r.until > t) return '末班车　' + Math.ceil(r.until - t) + ' s'
  if (r.hold > 0) return '▰ ' + Math.round(r.hold * 100) + '%'
  const alert = cycle(map.idx, t)
  if (map.idx === 4) return alert ? '查房中' : '查房间隙'
  if (map.idx === 6 && r.step) return alert ? '管道高压' : '正在泄压'
  if (map.idx === 8 && r.step) return alert ? '追光亮起' : '暗场'
  return ''
}
