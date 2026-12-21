import { shoot } from '../scripts/studio.mjs'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { lose } from '../src/phenomena.mjs'
const g = new Game({ level: 0 })
const p = g.add('甲'),
  q = g.add('乙')
g.input(p, { type: 'start' })
for (const player of [p, q]) g.input(player, { type: 'ready', level: 0 })
Object.assign(q, { x: p.x, z: p.z - 2.5, immune: 0 })
q.bag.splice(0, 5, 'lamp', 'water', 'bar', 'flare', 'clicker')
lose(g, q, '遇难')
await shoot({ width: 640, height: 360 }, async (page) => {
  const out = await page.evaluate(async (snapshot) => {
    await window.sceneData(0)
    const { w, s, draw, p } = window
    Object.assign(s, snapshot.s)
    Object.assign(p, { pitch: -0.43, bag: ['lamp'], light: true, slot: 0 })
    draw(1)
    const body = w.scene.getObjectByName('casualty')
    const pieces = body.children.slice(0, 6).map((p) => p.children[0].children.length)
    const drops = () => w.scene.children.filter((o) => o.name === 'salvage').length
    const count = drops()
    s.remains = []
    s.drops = []
    draw(1.1)
    return { pieces, count, after: drops(), visible: body.visible }
  }, g.snapshot())
  console.log(out)
  assert.equal(out.pieces.length, 6)
  assert.ok(out.pieces.every((n) => n > 0))
  assert.equal(out.count, 5)
  assert.ok(!out.visible && !out.after)
})
