import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { columns } from '../public/charts.js'
import { layout } from '../public/levels.js'
import { lighting, batches } from '../public/surfaces.js'
const records = JSON.parse(readFileSync('scripts/atlases.json'))
const sha = (data) => createHash('sha256').update(data).digest('hex')
test('逐面光照贴图与十二张室内地图、建筑面朝向和分块顺序一致', () => {
  for (let i = 0; i < 12; i++) {
    const env = lighting(layout(i))
    const { faces, lookup, rows } = env.atlas
    assert.equal(faces.length, records[i].faces)
    assert.equal(sha(JSON.stringify(faces)), records[i].order, '建筑面发生变化，需重新烘焙 ' + i)
    const jpg = readFileSync('public/lighting/' + i + '.jpg')
    assert.equal(sha(jpg), records[i].image)
    const sof = jpg.indexOf(Buffer.from([255, 192]))
    assert.ok(sof > 1)
    assert.equal(jpg.readUInt16BE(sof + 5), 32 * rows)
    assert.equal(jpg.readUInt16BE(sof + 7), 32 * columns)
    const samples = new Map()
    for (let k = faces.length - 1; k >= 0; k--) {
      const f = faces[k],
        { x, z, nx, ny, nz } = f
      assert.equal(lookup(x, z, nx, ny, nz), k)
      samples.set([nx, ny, nz].join(), k)
    }
    assert.equal(samples.size, 6)
    for (const k of samples.values()) {
      const b = batches({ ...env, bake: () => [1, 1, 1] }, null, null, { labels: [] })
      const { x, y, z, nx, ny, nz, w, h } = faces[k],
        kind = ny === 1 ? 1 : ny === -1 ? 2 : 0
      b.surface(kind, x, y, z, nx, ny, nz, w, h, [1, 1, 1], 1)
      const { radianceUV: uv, position } = b.pack()[kind]
      assert.equal(uv.length * 3, position.length * 2)
      for (const [j, edge] of [
        [0, 1.5],
        [uv.length - 2, 30.5],
      ]) {
        assert.ok(Math.abs(uv[j] * 32 * columns - 32 * (k % columns) - edge) < 0.001)
        assert.ok(Math.abs(uv[j + 1] * 32 * rows - 32 * Math.floor(k / columns) - edge) < 0.001)
      }
    }
  }
})
