import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indirectMap } from '../public/radiosity.js'
import { layout, path } from '../public/levels.js'
import { lighting, finishes } from '../public/surfaces.js'

test('反弹光经过转角逐次传递，不能穿过封闭隔墙或斜角', () => {
  const grid = ['########', '#...#..#', '###.#..#', '#...#..#', '########']
  const map = { w: 8, h: 5, at: (x, z) => grid[z][x] }
  const lamps = []
  lamps[9] = { energy: 1, tint: [1, 1, 1] }
  const color = [0.91, 0.81, 0.65]
  const first = indirectMap(map, lamps, color, color, 1)
  const accumulated = indirectMap(map, lamps, color, color)
  assert.deepEqual(first(3.5, 3.5), [0, 0, 0])
  const [r, g, b] = accumulated(3.5, 3.5)
  assert.ok(r > g && g > b && b > 0)
  assert.deepEqual(accumulated(5.05, 1.5), [0, 0, 0])
  const corner = { ...map, at: (x, z) => ((x === 1 && z === 1) || (x === 2 && z === 2) ? '.' : '#') }
  assert.deepEqual(indirectMap(corner, lamps, color, color)(2.01, 2.01), [0, 0, 0])
})
test('十层入口与现场均有有限的烘焙照度，各段卷闸关闭时不能抄近路', () => {
  for (let i = 0; i < 10; i++) {
    const m = layout(i),
      env = lighting(m)
    if (i === 2) {
      const l = env.lamps[0]
      const well = env.bake(l.x, env.h + 1.62, l.z, 0, 0, 1)
      assert.ok(
        well.every((c) => c > 0.78 && c <= 1),
        '采光井壁不得烘焙成负值',
      )
    }
    for (const p of [m.spawn, ...m.zones.flatMap((z) => z.sites)]) {
      for (const [y, ny] of [
        [0, 1],
        [env.h, -1],
      ]) {
        const light = env.bake(p.x, y, p.z, 0, ny, 0)
        assert.ok(
          light.every((c) => Number.isFinite(c) && c > 0 && c < 2),
          i + ' ' + JSON.stringify(light),
        )
      }
    }
    for (const z of m.zones) {
      m.setStage(z.no - 1)
      assert.ok(!path(m, m.spawn, z.sites[0]), '闭闸 ' + i + '/' + z.no)
      m.setStage(z.no)
      for (const site of z.sites) assert.ok(path(m, m.spawn, site), '通路 ' + i + '/' + site.id)
    }
  }
  assert.deepEqual(finishes[0].slice(0, 2), ['Wallpaper6', 'Carpet016'])
  assert.deepEqual(finishes[7].slice(0, 2), ['Wallpaper10', 'Carpet015'])
})

test('手电深度绘制被中断时，仍还原画面和持灯者原本的显隐状态', async () => {
  const { LightingRig, lightingUniforms } = await import('../public/shadows.js')
  const previous = {},
    bg = {},
    material = {}
  let target = previous
  const scene = { background: bg, overrideMaterial: material },
    localBody = { visible: true }
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: (v) => {
      target = v
    },
    render() {
      assert.equal(localBody.visible, false)
      assert.equal(scene.background, null)
      throw Error('中断深度绘制')
    },
  }
  const u = Object.fromEntries(Object.entries(lightingUniforms()).map(([k, value]) => [k, { value }]))
  const rig = new LightingRig({ u, scene, renderer, localBody })
  for (const original of [true, false]) {
    localBody.visible = original
    assert.throws(() => rig.shadow(rig.beam, 'torchMatrix', 'torchDepth'), /中断深度绘制/)
    assert.equal(scene.background, bg)
    assert.equal(scene.overrideMaterial, material)
    assert.equal(target, previous)
    assert.equal(localBody.visible, original)
  }
  rig.dispose()
})
