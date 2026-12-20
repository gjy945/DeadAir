// 侧光井只依附于实墙。每个受光格记录窗所在的格和朝向，射线遇墙、门、立柱即止。
// 第四通道的 0 表示无窗。1–72 对应有三条木板的窗，73–255 对应普通窗。
export function windowCode(rand) {
  return rand < 0.28
    ? 1 + Math.floor((rand * 72) / 0.28)
    : 73 + Math.min(182, Math.floor(((rand - 0.28) * 183) / 0.72))
}
export function wells(map, random) {
  const { idx, w, h } = map
  const panes = new Map(),
    field = new Uint8Array(w * h * 4)
  if (idx !== 9)
    for (const { i, j } of map.paths) {
      const r = map.roomAt(i, j)
      if (map.at(i, j) !== '.' || !map.blank(i, j)) continue
      for (const [a, c] of [
        [0, -1],
        [-1, 0],
        [1, 0],
        [0, 1],
      ]) {
        if (map.at(i + a, j + c) !== '#') continue
        const gallery =
          idx === 2 &&
          ((j === 5 && c === -1 && i >= 7 && i < 18) ||
            (i === 19 && a === 1 && j >= 6 && j <= 9) ||
            (j === 19 && c === -1 && i >= 5 && i < 8))
        const side = r && r.dx * a + r.dz * c === 1 && Math.abs(i - r.i) + Math.abs(j - r.j) >= r.depth
        if (!gallery && !side && (idx === 0 || random(i, j, 19 + idx) < 0.969)) continue
        if (
          r &&
          (!side ||
            (r.index + idx) % 4 === 3 ||
            Math.abs((i - r.i) * r.dz - (j - r.j) * r.dx - (r.index % 2 ? -0.5 : 0.5)) > 0.6)
        )
          continue
        if (field[(j * w + i) * 4 + 3]) continue
        panes.set(j * w + i, [a, c])
        const code = windowCode(random(i, j, 111 + a + c * 5))
        for (let n = 0; n < (idx === 2 ? 4 : 3); n++) {
          const x = i - a * n,
            y = j - c * n,
            k = (y * w + x) * 4
          if (
            map.at(x, y) !== '.' ||
            map.features.cellAt((x + 0.5) * 2.6, (y + 0.5) * 2.6)?.kind === 'ward' ||
            field[k + 3] ||
            map.roomAt(x, y) !== r
          )
            break
          field.set([a + 1, c + 1, n, code], k)
        }
        break
      }
    }
  return { panes, field }
}

export function fanlight({ box, cyl }, h, idx, rand) {
  const low = idx === 2 ? 1.27 : 1.16,
    top = h - 0.328,
    H = top - low,
    mid = (low + top) * 0.5
  const enamel = [0, 5, 7, 8].includes(idx) ? 0x503b29 : 0x3e4643
  const iron = 0x282c28
  const panes = idx === 2 ? 7 : 4
  if (rand < 0.28) {
    for (let k = 0; k < 3; k++) {
      const x = 0.62 + rand - 0.086 * k
      box(x, mid, 0.239, 0.153, H + 0.02, 0.041, k === 0 ? 0x5b4937 : 0x735e43, 0, (k - 1) * 0.126)
      box(x, mid + 0.33, 0.264, 0.029, 0.028, 0.014, 0x292a26)
    }
  }
  box(0, mid, 0.034, 2.24, H + 0.09, 0.068, iron)
  box(0, mid, 0.076, 2.141, H, 0.015, idx === 2 ? 0xffedc9 : idx === 4 ? 0xd2e1d6 : 0xdec8a1, 0, 0, 0, 'pane')
  for (const sign of [-1, 1]) {
    box(sign * 1.103, mid, 0.116, 0.092, H + 0.16, 0.219, enamel)
    box(sign * 1.049, mid, 0.166, 0.024, H, 0.05, 0x857e6c)
    box(0, mid + H * 0.5 * sign, 0.131, 2.29, 0.085, 0.247, enamel)
  }
  box(0, low - 0.085, 0.16, 2.38, 0.057, 0.307, 0x857962)
  for (let k = -2; k <= 2; k++) box(k * 0.354, mid, 0.128, k ? 0.033 : 0.058, H, 0.063, iron)
  for (let k = 1; k < panes; k++) box(0, low + (H * k) / panes, 0.12, 2.14, 0.035, 0.077, enamel)
  // 压条、垂下的拉绳，以及一片卡死的旧百叶。
  const side = rand > 0.55 ? 1 : -1
  cyl(0.921 * side, top - 0.484, 0.216, 0.009, 0.968, 0.009, iron)
  cyl(0.921 * side, top - 0.995, 0.216, 0.037, 0.072, 0.037, enamel)
  for (let k = 0; k < 2 + Math.floor(rand * 5); k++)
    box(0, top - 0.069 - k * 0.071, 0.177, 2.058, 0.016, 0.102, 0x83795f, 0, k === 4 ? 0.047 : 0, 0.58)
}
export function traces({ box, cyl }, idx, seed, r) {
  const paper = [0, 4, 5, 7, 8].includes(idx)
  const edge = seed > 0.56 ? 1 : -1
  // 杂物沿受损墙脚散落，避开房间中部的走道。
  const noise = (k) => Math.abs(Math.sin(seed * 657 + k * 31.117) * 163.7) % 1
  for (let k = 0; k < (paper ? 8 : 16); k++) {
    const size = 0.023 + 0.146 * noise(k)
    const x = edge * (0.43 + 0.63 * noise(k + 12))
    const z = 0.087 + noise(k + 91) ** 3 * 0.62
    const y = paper ? 0.002 : 0.012 + 0.029 * noise(k + 55)
    box(
      x,
      y / 2 + 0.003,
      z,
      size,
      y,
      size * (paper ? 1.33 : 0.59),
      paper ? (k % 3 ? 0xa79470 : 0x666453) : [0x514338, 0x825841, 0x958b72, 0x4b4940][k % 4],
      noise(k + 45) * 3,
      0.017 * edge,
    )
  }
  if (!r) return
  const variant = (idx + r.index) % 4
  if (variant === 0 || variant === 2) {
    const shelf = variant === 0 ? 0x5d4631 : 0x46534a
    for (const x of [-0.82, 0.82]) box(x, 1.56, 0.077, 0.037, 1.51, 0.061, shelf)
    for (let row = 0; row < 3; row++) {
      const y = 1.04 + 0.462 * row
      box(0, y, 0.161, 1.92, 0.036, 0.29, shelf)
      for (let k = 0; k < 8; k++) {
        const v = noise(k + row * 27)
        if (v < 0.32) continue
        const h = 0.146 + 0.216 * v
        const x = -0.79 + k * 0.223
        if (variant === 0) {
          box(x, y + 0.019 + h * 0.5, 0.148, 0.179, h, 0.226, k % 3 === 1 ? 0x85785e : 0x7e6242, 0.1 * v)
          box(x, y + 0.032 + h * 0.6, 0.264, 0.127, 0.056, 0.008, 0xcab895)
        } else {
          cyl(x, y + 0.018 + h * 0.5, 0.159, 0.131, h, 0.131, k % 2 ? 0x63442b : 0x465951)
          cyl(x, y + 0.024 + h, 0.159, 0.086, 0.024, 0.086, 0x272f2e)
          cyl(x, y + 0.012 + h * 0.41, 0.159, 0.133, 0.077, 0.133, 0xbdb294)
        }
      }
    }
  } else if (variant === 1) {
    box(0, 1.623, 0.068, 1.73, 1.043, 0.071, 0x453429)
    box(0, 1.623, 0.113, 1.661, 0.968, 0.036, 0x67553a)
    for (let k = 0; k < 7; k++) {
      const x = -0.62 + 0.396 * (k % 4) + 0.141 * noise(k),
        y = 1.384 + 0.431 * (k > 3 ? 1 : 0) + 0.093 * noise(k + 1)
      const z = 0.141 + k * 0.001
      box(x, y, z, 0.268, 0.343, 0.001, 0xb3a583, 0, 0.34 * (noise(k + 6) - 0.5))
      box(x, y + 0.14, z + 0.003, 0.022, 0.022, 0.007, 0x713e31)
      for (let n = 0; n < 5; n++)
        box(x, y + 0.064 - n * 0.035, z + 0.001, 0.143 + noise(k + n) * 0.06, 0.007, 0.001, 0x786655)
    }
  } else {
    cyl(0, 2.21, 0.197, 0.033, 2.23, 0.033, 0x484039, 0, Math.PI / 2)
    for (let k = 0; k < 19; k++) {
      const u = k * 0.062 - 0.94
      const d = 0.192 + 0.031 * Math.sin(k * 2.11)
      const height = 1.86 + 0.027 * noise(k)
      box(
        u,
        2.164 - height * 0.5,
        d,
        0.087,
        height,
        0.021,
        k % 2 ? 0x706b52 : 0x8e8567,
        0.65 * Math.cos(k * 2.11),
        0.008,
      )
    }
  }
}
