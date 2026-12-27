import test from 'node:test'
import assert from 'node:assert/strict'
import { Bindings, groups } from '../public/bindings.js'
import { visiblePane } from '../public/office-glass.js'

test('每项操作默认可用，重绑后释放旧键、保留左右修饰键和数字小键盘回车', () => {
  const b = new Bindings()
  for (const [, rows] of groups) for (const [id] of rows) assert.equal(b.resolve(id), id)
  assert.equal(b.resolve('NumpadEnter'), 'Enter')
  assert.equal(b.resolve('ControlRight'), 'ControlLeft')
  assert.equal(b.bind('KeyF', 'KeyK'), '')
  assert.equal(b.resolve('KeyF'), undefined)
  assert.equal(b.bind('ShiftLeft', 'KeyF'), '')
  assert.equal(b.resolve('ShiftRight'), undefined)
  assert.equal(b.bind('KeyB', 'ShiftRight'), '')
  const copy = new Bindings(JSON.parse(JSON.stringify(Object.fromEntries(b.codes))))
  assert.equal(copy.resolve('ShiftLeft'), 'KeyB')
  assert.equal(copy.resolve('ShiftRight'), 'KeyB')
  assert.equal(copy.resolve('KeyK'), 'KeyF')
  assert.equal(copy.label('ShiftLeft'), 'F')
  copy.load()
  assert.equal(copy.resolve('KeyF'), 'KeyF')
})
test('冲突、系统保留键和损坏的存档不会吞掉原有操作', () => {
  const b = new Bindings()
  for (const code of [
    'Escape',
    'AltLeft',
    'F11',
    'KeyB',
    'NumpadEnter',
    'ShiftRight',
    'ControlLeft',
    '<b>',
  ]) {
    assert.ok(b.bind('KeyF', code))
    assert.equal(b.resolve('KeyF'), 'KeyF')
  }
  for (const value of ['<input>', 42, 'KeyB', []]) {
    b.load({ KeyF: value })
    assert.equal(b.resolve('KeyF'), 'KeyF')
    assert.equal(b.resolve('KeyB'), 'KeyB')
  }
})
test('办公室只有可见分块中的黑窗参与实时反射，重新走近后立即恢复', () => {
  const chunk = { visible: false }
  const pane = { visible: true, parent: { visible: true, parent: chunk } }
  assert.equal(visiblePane(pane), false)
  chunk.visible = true
  assert.equal(visiblePane(pane), true)
  pane.visible = false
  assert.equal(visiblePane(pane), false)
})
