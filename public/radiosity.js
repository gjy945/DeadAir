// 光照图覆盖整层，避免分块边界出现亮缝。首轮注入顶灯通量，此后每轮只传递上轮的反射量。
// 封闭方向的能量由本侧墙面反射，固定隔墙及卷闸两侧互不交换。
export function indirectMap(map, lights, wall, floor, passes = 5) {
  const { w, h } = map
  const count = w * h,
    indices = [],
    mask = new Uint8Array(count)
  for (let z = 1; z < h - 1; z++)
    for (let x = 1; x < w - 1; x++) {
      const c = map.at(x, z)
      if (!c || '#GX'.includes(c)) continue
      const k = x + z * w
      mask[k] = 1
      indices.push(k)
    }
  const total = new Float32Array(count * 3)
  let prev = new Float32Array(total.length),
    next = new Float32Array(total.length)
  for (const k of indices) {
    const source = lights[k]
    if (source) for (let c = 0; c < 3; c++) prev[3 * k + c] = source.tint[c] * source.energy
  }
  const reflect = wall.map((v, c) => 0.25 + 0.32 * v * v + 0.18 * floor[c] * floor[c])
  for (let bounce = 0; bounce < passes; bounce++) {
    for (const k of indices) {
      const i = 3 * k,
        left = mask[k - 1] ? i - 3 : i,
        right = mask[k + 1] ? i + 3 : i
      const top = mask[k - w] ? i - 3 * w : i,
        bottom = mask[k + w] ? i + 3 * w : i
      for (let c = 0; c < 3; c++) {
        const spread = prev[left + c] + prev[right + c] + prev[top + c] + prev[bottom + c]
        next[i + c] = reflect[c] * (0.19 * spread + 0.24 * prev[i + c])
        total[i + c] += next[i + c]
      }
    }
    const swap = prev
    prev = next
    next = swap
  }
  // 坐标以格为单位。对角采样须存在至少一条畅通的直角路径，避免隔墙串色。
  return function sample(x, z) {
    const u = Math.floor(x),
      v = Math.floor(z),
      k = u + w * v
    if (!mask[k]) return [0, 0, 0]
    const dx = x - u - 0.5,
      dz = z - v - 0.5,
      a = k + Math.sign(dx),
      b = k + w * Math.sign(dz),
      d = a + b - k
    const fx = Math.abs(dx),
      fz = Math.abs(dz)
    const center = (1 - fx) * (1 - fz),
      side = mask[a] * fx * (1 - fz),
      front = mask[b] * fz * (1 - fx)
    const diagonal = mask[a] || mask[b] ? mask[d] * fx * fz : 0
    const sum = center + side + front + diagonal
    const out = []
    for (let c = 0; c < 3; c++)
      out.push(
        (center * total[3 * k + c] +
          side * total[3 * a + c] +
          front * total[3 * b + c] +
          diagonal * total[3 * d + c]) /
          sum,
      )
    return out
  }
}
