// A second route through the existing public buildings. Numbers refer to the
// printed plan, never to client-supplied coordinates or a second map.
export const escapes = [
  {
    name: '占线',
    exit: 'G',
    steps: ['接起营业厅的红电话。', '让同伴回拨，或自己到值班电梯前按 J。铃响时靠近电梯。'],
  },
  { name: '跨接', exit: '3', steps: ['拿到任意一枚熔芯。', '去对侧熔芯旁按 G 跨接两路。停电后摸回配线盘。'] },
  {
    name: '平水',
    exit: 'G',
    steps: ['看向 8 bar 阀脚，停住等水纹消失。', '沿涟漪到 5 bar，低头静候。', '最后去 2 bar，别惊动水面。'],
  },
  {
    name: '末班车',
    exit: 'D',
    steps: ['在甲区缴费机前按 X 敲出发车信号。', '沿车道赶到丙区。错过末班车就回甲区再敲一次。'],
  },
  {
    name: '查房',
    exit: 'G',
    steps: ['在 11 床旁关灯。红灯查房时保持静止。', '去 17 床等下一次查房。红灯时别动。'],
  },
  {
    name: '消磁',
    exit: '3',
    steps: ['收听图纸上标「带」的遗失录音。', '关灯把原声带回录音机。途中开灯会抹掉录音。'],
  },
  {
    name: '蒸汽盲区',
    exit: 'G',
    steps: ['蹲到一号继电器旁听泄压声。', '泄压时赶到三号继电器。高压时蹲下或停住。'],
  },
  { name: '空房', exit: '3', steps: ['在 301 门前按 X 敲门。', '找铁柜藏好，等门外脚步停下。'] },
  {
    name: '谢幕',
    exit: '2',
    steps: ['从舞台听一次报时。', '背对放映室，面朝舞台后退穿过观众席。追光扫过时停住。'],
  },
  {
    name: '盲听',
    exit: 'G',
    steps: [
      '到 1990 旁按 T 关闭回声。',
      '黑暗中摸到 1998 旁，按 T 恢复回声。',
      '循回声找到 2006，再按 T 关掉它。',
    ],
  },
]
export function escapeHint(map, s) {
  const r = s.escape,
    route = escapes[map.episode]
  if (!r || !route) return ''
  const exit = map.items.find((o) => o.s === route.exit)
  return route.name + '　·　' + (route.steps[r.step] ?? '前往' + exit.label + '，按 F 撤离。')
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
  if (map.idx === 4) return alert ? '查房　静止' : '查房间隙'
  if (map.idx === 6 && r.step) return alert ? '高压　蹲下' : '正在泄压'
  if (map.idx === 8 && r.step) return alert ? '追光　停步' : '暗场　后退'
  return ''
}
