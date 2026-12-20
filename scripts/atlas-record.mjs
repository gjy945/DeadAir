// 同一张 JPEG 即使长宽相同也可能属于另一版地图。记录生成时的建筑面顺序和光源数。
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { layout } from '../public/levels.js'
import { lighting } from '../public/surfaces.js'
const path = 'scripts/atlases.json'
const data = existsSync(path) ? JSON.parse(readFileSync(path)) : {}
for (const n of process.argv.slice(2)) {
  const idx = Number(n)
  const { faces, rows } = lighting(layout(idx)).atlas
  const source = readFileSync((process.env.BAKE_DIR || '.work/irradiance') + '/' + idx + '.bin')
  if (
    source.readUInt32LE(0) !== idx ||
    source.readUInt32LE(8) !== rows ||
    source.readUInt32LE(12) !== faces.length
  )
    throw Error('错误的场景索引或面数 ' + n)
  const sha = (buf) => createHash('sha256').update(buf).digest('hex')
  data[idx] = {
    faces: faces.length,
    lights: source.readUInt32LE(16),
    order: sha(JSON.stringify(faces)),
    scene: sha(source),
    image: sha(readFileSync('public/lighting/' + idx + '.jpg')),
  }
}
writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
