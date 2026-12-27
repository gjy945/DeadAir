// Gameplay uses the original action codes internally. Menu navigation and numeric
// puzzle input stay physical, even when a player has rebound the number row.
export const groups = [
  [
    '移动',
    [
      ['KeyW', '前进'],
      ['KeyS', '后退'],
      ['KeyA', '左移'],
      ['KeyD', '右移'],
      ['ShiftLeft', '奔跑'],
      ['Space', '跳跃 / 上浮'],
      ['ControlLeft', '按住蹲下'],
      ['KeyC', '切换蹲姿'],
      ['KeyQ', '左探头 / 上一位队友'],
      ['KeyE', '右探头 / 下一位队友'],
    ],
  ],
  [
    '随身装备',
    [
      ['KeyF', '交互 / 拾取'],
      ['KeyR', '按住对焦'],
      ['KeyB', '背包'],
      ['KeyG', '闪光 / 除雾'],
      ['Digit1', '快捷栏 1'],
      ['Digit2', '快捷栏 2'],
      ['Digit3', '快捷栏 3'],
      ['KeyX', '敲击机壳'],
      ['KeyT', '回声测距'],
      ['KeyH', '重听录音'],
      ['KeyJ', '回拨电话'],
      ['KeyP', '暂停'],
    ],
  ],
  [
    '图纸与通话',
    [
      ['Tab', '按住查看图纸'],
      ['KeyM', '切换地图范围'],
      ['KeyZ', '标记 / 报路'],
      ['Enter', '聊天 / 便笺'],
      ['KeyV', '语音'],
    ],
  ],
  [
    '键盘视角',
    [
      ['ArrowLeft', '向左看'],
      ['ArrowRight', '向右看'],
      ['ArrowUp', '抬头'],
      ['ArrowDown', '低头'],
    ],
  ],
]
const names = new Map(groups.flatMap(([, rows]) => rows))
const aliases = new Map([
  ['ControlRight', 'ControlLeft'],
  ['ShiftRight', 'ShiftLeft'],
  ['NumpadEnter', 'Enter'],
])
const canonical = (code) => aliases.get(code) || code
const allowed =
  /^(Key[A-Z]|Digit\d|Numpad\d|Space|Enter|Tab|ControlLeft|ShiftLeft|Arrow(?:Up|Down|Left|Right)|Minus|Equal|BracketLeft|BracketRight|Backslash|Comma|Period|Slash|Semicolon|Quote|Backquote)$/
const labels = new Map(
  Object.entries({
    ControlLeft: 'Ctrl',
    ShiftLeft: 'Shift',
    Space: '空格',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Semicolon: ';',
    Quote: "'",
    Backquote: '`',
  }),
)
export function keyName(code) {
  return labels.get(code) || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, '小键盘 ')
}
export class Bindings {
  constructor(saved) {
    this.load(saved)
  }
  load(saved) {
    const entries = [...names.keys()].map((id) => [id, saved?.[id] ?? id])
    const values = entries.map(([, v]) => v)
    if (
      values.some((v) => typeof v !== 'string' || !allowed.test(v)) ||
      new Set(values).size !== entries.length
    )
      return this.load()
    this.codes = new Map(entries)
    this.actions = new Map(entries.map(([k, v]) => [v, k]))
  }
  resolve(code) {
    return this.actions.get(canonical(code))
  }
  label(id) {
    return keyName(this.codes.get(id) || id)
  }
  bind(id, physical) {
    const code = canonical(physical)
    if (!names.has(id) || !allowed.test(code)) return '请使用字母、数字、方向键或常用控制键'
    const other = this.resolve(code)
    if (other && other !== id) return '已用于「' + names.get(other) + '」，请换一个键'
    this.actions.delete(this.codes.get(id))
    this.codes.set(id, code)
    this.actions.set(code, id)
    return ''
  }
}
export const bindings = new Bindings()
export const label = (id) => bindings.label(id)

// Only run on authored gameplay text. Never touch messages, user names or puzzle codes.
export function controlHint(text) {
  if (!text || typeof text !== 'string') return text
  return text.replace(/\b(?:WASD|Shift|Ctrl|Tab|[WASDFGRHZB])\b|空格/g, (key, at) => {
    if (key === 'WASD') return [...key].map((k) => label('Key' + k)).join(' ')
    if (
      key.length === 1 &&
      !/^(?:[ 　]*(?:朝视线|加速|前进|后退|刹车|转向|敲|试|除雾|启动|打开|开关|切换|上浮|报路|鸣笛|测|操作|拾|照|冲|跳|下潜|点火|切近光|移动|对焦|换人|回拨|[\/]))/.test(
        text.slice(at + 1),
      ) &&
      !/按(?:住)?[ 　]*$/.test(text.slice(0, at))
    )
      return key
    return label({ Shift: 'ShiftLeft', Ctrl: 'ControlLeft', Tab: 'Tab', 空格: 'Space' }[key] || 'Key' + key)
  })
}
