import { roomFurniture } from './rooms.js'
// 只在已有实体占地内摆放落地道具。碰撞、静态批处理与 glTF 实例读取相同的型号。
export function fixture(idx, s, i, j) {
  const u = ((i * 131 + j * 71 + idx * 11) % 101) / 101
  // Only the night office uses the extended reception furniture catalogue.
  if (idx === 11) {
    if (s === 'T' && j < 14) return i % 3 ? 'luggage' : 'chairs'
    if (s === 'T' && j > 154 && i < 135) return u < 0.52 ? 'sofa' : 'chairs'
    if (s === 'T' && i > 245) return u < 0.4 ? 'luggage' : 'recorder'
    if (s === 'T' && j < 53) return u < 0.51 ? 'projection' : 'desk'
    if (s === 'R' && j > 80 && i < 55) return 'service'
    if (s === 'R' && j > 144 && i > 239) return 'store'
    return fixture(0, s, i, j)
  }
  if (idx === 1 && s === 'B') return 'drums'
  if (idx === 1 && s === 'K') return 'store'
  if (idx === 1 && s === 'A') return 'consignment'
  if (s === 'T') {
    const specified = roomFurniture(idx, i, j)
    if (specified) return specified
    if (idx === 0 && i === 3) return 'recorder'
    if (idx === 0) return u < 0.32 ? 'parcel' : 'desk'
    if (idx === 1 || idx === 3 || idx === 6)
      return u < 0.35 ? 'service' : u < 0.6 ? 'dynamo' : u < 0.81 ? 'trolley' : 'desk'
    if (idx === 4) return u < 0.26 ? 'exam' : u < 0.58 ? 'clinic' : 'medic'
    if (idx === 5) return u < 0.32 ? 'parcel' : u < 0.48 ? 'recorder' : 'desk'
    if (idx === 7) return u < 0.41 ? 'sofa' : u < 0.63 ? 'luggage' : u < 0.8 ? 'chairs' : 'desk'
    if (idx === 8) return u < 0.45 ? 'projection' : u < 0.78 ? 'recorder' : 'parcel'
  }
  if (s === 'B' && idx === 4 && (u < 0.32 || (i === 7 && j === 13) || (i === 5 && j === 10))) return 'wheel'
  if (s === 'R') {
    if (idx === 5) return 'files'
    if (idx === 7) return u < 0.56 ? 'library' : 'luggage'
    if (idx === 0 || idx === 8 || idx === 4) return u < 0.42 ? 'cupboard' : 'files'
    if ((idx === 1 && u < 0.21) || (idx === 6 && u < 0.35)) return 'compressor'
    if (idx === 3 && u < 0.47) return 'service'
  }
  if (s === 'O') {
    if (idx === 4) return 'instruments'
    if (idx === 7) return 'clock'
    if (idx === 5 || idx === 8) return 'store'
  }
  return ''
}
const dimensions = {
  drums: [0.995, 0.34],
  consignment: [0.76, 0.635],
  wheel: [0.53, 0.64],
  clock: [0.359, 0.28],
  service: [0.7, 0.49],
  trolley: [0.85, 0.56],
  medic: [0.85, 0.56],
  compressor: [1.04, 0.45],
  dynamo: [0.741, 0.5],
  luggage: [1.14, 0.58],
  store: [1.02, 0.383],
  instruments: [1.16, 0.309],
  cupboard: [1.16, 0.309],
  library: [0.864, 0.391],
  files: [1.24, 0.631],
  chairs: [1.035, 0.486],
  sofa: [1.15, 0.55],
}
const desk = [1.061, 0.548]
export const footprint = (kind) => dimensions[kind] || desk
export function limits(kind, dx, dz) {
  const size = footprint(kind)
  return dx < size[0] && dz < size[1]
}
export const deskKind = (k) => ['exam', 'desk', 'projection', 'recorder', 'clinic', 'parcel'].includes(k)
