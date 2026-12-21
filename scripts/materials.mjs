import { createHash } from 'node:crypto'
import { mkdirSync, renameSync, readFileSync, existsSync } from 'node:fs'
const names =
  'denim_fabric_05 brown_leather rust_coarse_01 leather_white rusty_metal_04 dirty_carpet decrepit_wallpaper ceiling_interior painted_worn_brick concrete_floor_worn_02 blue_floor_tiles_01 dirty_tiles metal_grate_rusty metal_plate_02 rusty_metal_sheet old_wooden_floor_02 wood_table_001 grey_plaster grey_plaster_02 peeling_painted_wall concrete painted_plaster_wall floor_tiles_08 old_linoleum_flooring_01 brown_brick_02 floor_tiles_09 dark_wood diagonal_parquet'.split(
    ' ',
  )
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
const get = async (url, ...args) =>
  (
    await promisify(execFile)('curl', ['-fsSL', '--max-time', '55', '--retry', '1', url, ...args], {
      maxBuffer: 5000000,
    })
  ).stdout
const hd = process.argv.includes('--ultra')
if (hd)
  names.push(
    ...'asphalt_02 grass_ground concrete_pavement_02 grey_roof_tiles_02 white_plaster_rough_01'.split(' '),
  )
const folder = hd ? 'public/tex/hd' : 'public/tex'
mkdirSync(folder, { recursive: true })
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
for (const n of requested) if (!names.includes(n)) throw Error('未知材质 ' + n)
const q = (requested.length ? requested : names).filter(
  (n) => !hd || !['old_wooden_floor_02', 'painted_worn_brick'].includes(n),
)
let failed = 0
async function fetchSet() {
  while (q.length) {
    const name = q.shift()
    try {
      const a = JSON.parse(await get('https://api.polyhaven.com/files/' + name))
      for (const [label, key] of [
        ['', 'Diffuse'],
        ['-n', 'nor_gl'],
        ['-arm', 'arm'],
        ...(hd && a.Displacement?.['2k']?.jpg ? [['-height', 'Displacement']] : []),
      ]) {
        const path = folder + '/' + name + label + '.jpg'
        const info = a[key][hd ? '2k' : '1k'].jpg
        const valid = (p) =>
          existsSync(p) && createHash('md5').update(readFileSync(p)).digest('hex') === info.md5
        if (valid(path)) continue
        await get(info.url, '-o', path + '.part')
        if (!valid(path + '.part')) throw new Error('文件校验不一致 ' + path)
        renameSync(path + '.part', path)
        console.log('Saved', path)
      }
    } catch (e) {
      failed++
      console.log('FAILED', name, e.message.slice(0, 160))
    }
  }
}
await Promise.all(Array.from({ length: 6 }, fetchSet))
if (failed) process.exitCode = 1
