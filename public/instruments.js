import { films, printFilm } from './films.js'
import * as T from './vendor/three.module.min.js'
import { renderInstrument, photoFor } from './bench-art.js'
import { startWork } from './workbench.js'
import { column, knockAt } from './night.js'

// 坐标相对设备背板，只有活动部件单独绘制。底片和灯箱随所在分区卸载。
export function instruments(role, t, scene, { box, cyl, round, cable, coords, tag }, task) {
  const { o } = t,
    black = 0x1b1c1e,
    bronze = 0xad8050,
    steel = 0x747570,
    ivory = 0xd4cfb3
  function mount(g, m, x, y, z) {
    const mesh = new T.Mesh(g, m),
      [a, b] = coords(x, z)
    mesh.position.set(a, y, b)
    mesh.rotation.y = o.rot
    scene.add(mesh)
    return mesh
  }
  const enamel = (c) => new T.MeshStandardMaterial({ color: c, metalness: 0.52, roughness: 0.26 })
  if (task?.family) {
    const f = task.family
    const housing = {
      film: 0x433934,
      lock: 0x385859,
      ecg: 0xb3b09b,
      registry: 0x653c20,
      grid: 0x46513c,
      lot: 0x63523a,
      archive: 0x635446,
      steam: 0x693f32,
      stage: 0x442525,
      sonar: 0x283231,
    }[f]
    const sheet = ['archive', 'registry'].includes(f)
    round(0, 1.344, -0.026, 0.99, 0.736, 0.188, housing)
    round(0, 1.388, 0.077, 0.892, 0.48, 0.072, sheet ? bronze : black)
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const texture = new T.CanvasTexture(c)
    texture.colorSpace = T.SRGBColorSpace
    texture.minFilter = T.LinearFilter
    texture.generateMipmaps = false
    const monitor = mount(
      new T.PlaneGeometry(0.821, 0.411),
      new T.MeshBasicMaterial({ map: texture }),
      0,
      1.389,
      0.116,
    )
    const ctx = c.getContext('2d')
    const im = ['film', 'archive'].includes(f)
      ? photoFor(task, () => {
          t.painted = -10
        })
      : null
    t.painted = -10
    t.monitor = (s, time, ok, detail) => {
      const width = detail ? 1024 : 512
      if (c.width !== width) {
        texture.dispose()
        c.width = width
        c.height = width / 2
        t.painted = -10
      }
      const a = s.stage === o.sector ? s.field.work?.[o.site] : null
      if (t.nonce !== s.nonce || !t.initial) {
        t.nonce = s.nonce
        t.initial = startWork(task, o.site, s.nonce, 0)
      }
      if (time - t.painted < 0.125 && time >= t.painted) return
      // 纸张和静态仪表只在输入、灯色或反馈变化时上传。心电与测距仍按时钟刷新。
      const moving = f === 'ecg' || f === 'sonar' || f === 'grid'
      const key = [s.nonce, ok, !!a, a?.acted, a?.feedback && time - a.acted < 1.55, im?.complete].join('/')
      if (!moving && key === t.lastScreen && t.painted >= 0) return
      t.lastScreen = key
      t.painted = time
      renderInstrument(ctx, task, a || t.initial, time, im)
      monitor.material.color.setScalar(ok ? 0.47 : sheet ? 0.74 : 1)
      texture.needsUpdate = true
    }
    if (f === 'film' || f === 'archive') {
      for (const x of [-0.302, 0.302]) {
        cyl(x, 1.077, 0.12, 0.083, 0.061, 0.083, steel, 0, 0, Math.PI / 2)
        for (let h = 0; h < 6; h++)
          cyl(
            x + 0.051 * Math.cos((h * Math.PI) / 3),
            1.077 + 0.051 * Math.sin((h * Math.PI) / 3),
            0.152,
            0.015,
            0.005,
            0.015,
            black,
            0,
            0,
            Math.PI / 2,
          )
      }
      box(0, 1.068, 0.137, 0.42, 0.03, 0.014, black)
      for (let j = 0; j < 15; j++) box(-0.195 + j * 0.028, 1.077, 0.146, 0.016, 0.006, 0.005, ivory)
    } else if (f === 'registry') {
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 0.2
        round(x, 1.059, 0.103, 0.13, 0.077, 0.077, bronze)
        const loop = new T.TorusGeometry(0.034, 0.006, 7, 14)
        mount(loop, enamel(0x946836), x, 1.016, 0.157)
        box(x, 0.932, 0.157, 0.014, 0.133, 0.014, bronze)
        for (let h = 0; h < 3; h++)
          box(x + 0.009, 0.88 + h * 0.016, 0.155, 0.034 + 0.008 * ((h + j) % 3), 0.007, 0.016, bronze)
      }
    } else if (f === 'lock' || f === 'steam') {
      for (const x of [-0.31, 0, 0.31]) {
        cyl(x, 0.54, 0.035, 0.032, 1.075, 0.032, bronze)
        cyl(x, 0.837, 0.069, 0.032, 0.195, 0.032, steel, 0, 0, Math.PI / 2)
        const ring = new T.TorusGeometry(0.093, 0.012, 8, 28)
        mount(ring, enamel(f === 'lock' ? 0x267571 : 0xb74120), x, 0.837, 0.171)
        for (let i = 0; i < 3; i++) box(x, 0.837, 0.168, 0.188, 0.011, 0.012, steel, 0, (i * Math.PI) / 3)
      }
    } else if (f === 'ecg') {
      for (const x of [-0.32, -0.22, -0.12]) cyl(x, 1.071, 0.096, 0.035, 0.054, 0.035, black, 0, 0, Math.PI / 2)
      for (let i = 0; i < 3; i++)
        cable(
          [
            [0.12 + i * 0.075, 1.069, 0.112],
            [0.1 + i * 0.061, 0.54 - i * 0.054, 0.254],
            [-0.21, 0.42 + i * 0.074, 0.17],
            [-0.47, 1.21 + i * 0.044, 0.034],
          ],
          0.009,
          [black, 0x8a3030, ivory][i],
        )
      for (let i = 0; i < 8; i++) box(0.462, 1.54 - i * 0.034, 0.072, 0.035, 0.012, 0.012, black)
    }
    if (f === 'grid') {
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.152
        cyl(x, 1.023, 0.09, 0.023, 0.192, 0.023, bronze)
        for (let j = 0; j < 4; j++) cyl(x, 1.061 - j * 0.03, 0.09, 0.031, 0.024, 0.054, ivory)
        cable(
          [
            [x, 0.928, 0.09],
            [x, 0.732, 0.19],
            [x + 0.079, 0.587, 0.093],
            [x + 0.051, 0.403, 0.044],
          ],
          0.009,
          i % 2 ? black : 0x7a3021,
        )
      }
    } else if (f === 'lot') {
      box(0, 1.043, 0.109, 0.846, 0.084, 0.05, black)
      for (let k = 0; k < 8; k++)
        box(-0.367 + 0.105 * k, 1.043, 0.14, 0.057, 0.084, 0.021, k === 7 ? 0xaf301c : 0xdfae41, 0, -0.42)
      for (let k = -1; k <= 1; k++) cyl(k * 0.273, 0.931, 0.136, 0.043, 0.074, 0.043, steel, 0, 0, Math.PI / 2)
    } else if (f === 'stage') {
      for (let k = 0; k < 6; k++) {
        const x = k * 0.131 - 0.328
        box(x, 1.046, 0.091, 0.056, 0.149, 0.029, black)
        box(x, 1.046, 0.109, 0.009, 0.139, 0.017, steel)
        round(x, 1.012 + 0.039 * Math.sin(k * 4), 0.146, 0.077, 0.042, 0.06, [ivory, 0xa13a2a, bronze][k % 3])
      }
    } else if (f === 'sonar') {
      for (const sign of [-1, 1]) {
        for (let k = 0; k < 4; k++)
          mount(new T.TorusGeometry(0.077 - 0.012 * k, 0.005, 6, 24), enamel(steel), sign * 0.264, 1.034, 0.089)
        cable(
          [
            [sign * 0.29, 0.966, 0.092],
            [sign * 0.249, 0.614, 0.148],
            [sign * 0.111, 0.797, 0.109],
            [sign * 0.132, 1.013, 0.106],
          ],
          0.008,
          black,
        )
      }
      cyl(0, 1.03, 0.074, 0.079, 0.118, 0.079, bronze, 0, 0, Math.PI / 2)
    }
    tag(task.script, 1.69, 0.081, 0.48, 0.075, ivory, black)
    return true
  }
  if (role === 'negative') {
    round(0, 1.28, -0.039, 0.58, 0.68, 0.157, black)
    for (const sign of [-1, 1]) {
      const x = sign * 0.167
      cyl(x, 1.545, 0.072, 0.155, 0.111, 0.155, steel, 0, 0, Math.PI / 2)
      cyl(x, 1.545, 0.133, 0.143, 0.021, 0.143, black, 0, 0, Math.PI / 2)
      for (let i = 0; i < 6; i++)
        cyl(
          x + 0.09 * Math.cos(i * 1.047),
          1.545 + 0.09 * Math.sin(i * 1.047),
          0.148,
          0.035,
          0.013,
          0.035,
          steel,
          0,
          0,
          Math.PI / 2,
        )
      cyl(x, 1.545, 0.15, 0.029, 0.042, 0.029, bronze, 0, 0, Math.PI / 2)
    }
    for (let i = 0; i < 9; i++)
      round(0, 1.22, 0.044 + i * 0.021, 0.348 - 0.011 * i, 0.32 - 0.009 * i, 0.025, i % 2 ? 0x3a3633 : black)
    for (let i = 0; i < 7; i++)
      cyl(
        0,
        1.22,
        0.24 + i * 0.013,
        0.107 - i * 0.004,
        0.019,
        0.107 - i * 0.004,
        i % 3 ? black : bronze,
        0,
        0,
        Math.PI / 2,
      )
    const glass = mount(new T.SphereGeometry(0.073, 24, 12), enamel(0x10252a), 0, 1.22, 0.321)
    glass.scale.z = 0.29
    tag('16 mm    /    ASA 400', 1.008, 0.05, 0.29, 0.06, black, ivory)
    cable(
      [
        [0.23, 1.16, 0.068],
        [0.303, 0.86, 0.132],
        [0.149, 0.44, 0.19],
        [-0.23, 0.22, 0.02],
        [-0.29, 0.91, 0.022],
      ],
      0.011,
      black,
    )
  } else if (role === 'tide') {
    round(0, 1.301, -0.028, 0.435, 0.84, 0.155, 0x21434c)
    box(0, 1.31, 0.068, 0.34, 0.63, 0.042, 0x948e73)
    box(0, 1.116, 0.099, 0.34, 0.174, 0.012, 0x17704c)
    for (let i = 0; i <= 28; i++)
      for (const sign of [-1, 1])
        box(sign * 0.129, 1.03 + i * 0.02, 0.11, i % 5 ? 0.048 : 0.082, 0.005, 0.01, black)
    for (const y of [0.934, 1.673]) {
      cyl(0, y, 0.13, 0.093, 0.089, 0.093, bronze)
      cyl(0, y - 0.052, 0.13, 0.08, 0.024, 0.08, steel)
    }
    const tube = mount(
      new T.CylinderGeometry(0.065, 0.065, 0.651, 24),
      new T.MeshStandardMaterial({
        color: 0x91ced4,
        transparent: true,
        opacity: 0.27,
        roughness: 0.12,
        depthWrite: false,
      }),
      0,
      1.304,
      0.14,
    )
    tube.renderOrder = 2
    mount(new T.PlaneGeometry(0.338, 0.174), new T.MeshBasicMaterial({ color: 0x207255 }), 0, 1.116, 0.106)
    t.float = mount(
      new T.CylinderGeometry(0.059, 0.052, 0.074, 24),
      new T.MeshBasicMaterial({ color: 0xec3b16 }),
      0,
      1.18,
      0.14,
    )
    cyl(0, 0.45, 0.13, 0.037, 0.91, 0.037, bronze)
    tag('LOW    ▼    0.31', 0.815, 0.059, 0.35, 0.086, ivory, 0x17523b)
  } else if (role === 'bleach') {
    round(0, 1.334, -0.037, 0.714, 0.78, 0.164, steel)
    box(0, 1.343, 0.054, 0.651, 0.71, 0.035, black)
    const c = document.createElement('canvas')
    c.width = 600
    c.height = 680
    const ctx = c.getContext('2d')
    const fog = new T.CanvasTexture(c)
    fog.colorSpace = T.SRGBColorSpace
    const im = new Image()
    im.onload = () => {
      ctx.drawImage(im, 0, 0, c.width, c.height)
      fog.needsUpdate = true
      t.showMetal = (nonce) => {
        ctx.save()
        ctx.scale(0.5, 0.5)
        printFilm(ctx, im, films(nonce))
        ctx.restore()
        fog.needsUpdate = true
        t.showMetal = null
      }
    }
    im.src = '/props/radiograph.jpg'
    t.plate = mount(new T.PlaneGeometry(0.594, 0.665), new T.MeshBasicMaterial({ map: fog }), 0, 1.343, 0.076)
    for (let i = 0; i < 10; i++) box(-0.237 + 0.052 * i, 0.98, 0.064, 0.035, 0.009, 0.01, black)
    cable(
      [
        [0.3, 1.1, 0],
        [0.4, 0.58, 0.14],
        [0.55, 0.305, 0.04],
      ],
      0.012,
      black,
    )
  } else if (role === 'knock') {
    const oak = 0x562c19
    // 客房的传物窗嵌在墙里，窗台和投递槽都在腰间，地面没有假门槛。
    box(0, 1.284, -0.072, 1.22, 0.898, 0.113, oak)
    round(0, 1.306, -0.01, 1.046, 0.715, 0.057, 0x39211a)
    round(0, 1.308, 0.011, 0.979, 0.65, 0.042, oak)
    for (const side of [-1, 1]) {
      box(side * 0.576, 1.29, 0.003, 0.082, 0.904, 0.134, 0x321e16)
      box(side * 0.537, 1.29, 0.072, 0.009, 0.904, 0.011, bronze)
      box(0, 1.29 + side * 0.415, 0.011, 1.247, 0.083, 0.147, oak)
      for (const y of [1.116, 1.536]) {
        round(side * 0.487, y, 0.061, 0.14, 0.081, 0.026, bronze)
        cyl(side * 0.52, y, 0.083, 0.021, 0.097, 0.021, bronze)
      }
    }
    box(0, 0.853, 0.154, 1.326, 0.066, 0.443, 0x44291b)
    box(0, 0.879, 0.367, 1.34, 0.038, 0.024, bronze)
    box(0, 1.03, 0.044, 0.899, 0.134, 0.025, bronze)
    box(0, 1.026, 0.061, 0.842, 0.083, 0.014, black)
    round(0, 1.39, 0.049, 0.133, 0.286, 0.062, bronze)
    cyl(0, 1.442, 0.101, 0.038, 0.179, 0.038, bronze, 0, Math.PI / 2)
    const ring = new T.TorusGeometry(0.093, 0.014, 12, 32)
    ring.translate(0, -0.088, 0)
    t.knocker = mount(ring, enamel(0x87603e), 0, 1.437, 0.116)
    t.slit = mount(
      new T.PlaneGeometry(0.825, 0.032),
      new T.MeshBasicMaterial({ color: 0xffbf61 }),
      0,
      1.026,
      0.071,
    )
    t.slit.visible = false
    t.keyhole = mount(
      new T.CircleGeometry(0.018, 16),
      new T.MeshBasicMaterial({ color: 0x150c07 }),
      -0.292,
      1.285,
      0.051,
    )
    t.shade = mount(
      new T.PlaneGeometry(0.17, 0.032),
      new T.MeshBasicMaterial({ color: 0x241107 }),
      0,
      1.026,
      0.076,
    )
    t.shade.visible = false
    t.slideShade = (f) => {
      const [x, z] = coords(f, 0.076)
      t.shade.position.set(x, 1.026, z)
    }
  } else return false
  t.role = role
  return true
}
export function statusLight(r, p, s, t, ultra = false) {
  const a = p.action?.id === r.o.id ? p.action : null
  if (r.monitor && Math.hypot(p.x - r.o.x, p.z - r.o.z) < 14) {
    r.monitor(s, t, s.stage > r.o.sector || (s.stage === r.o.sector && s.field.used.includes(r.o.site)), ultra)
  }
  const yellow = 0xffb83b
  if (r.role === 'negative') return a && t - a.at >= 1.65 ? 0xf7ffff : yellow
  if (r.float) {
    const h = s.stage > r.o.sector || (s.stage === r.o.sector && s.field.latched) ? 0 : column(t, r.o.site)
    r.float.position.y = 1.03 + 0.56 * h
    return h <= 0.31 ? 0x5aff9a : 0xff4014
  }
  if (r.plate) {
    if (s.stage > r.o.sector || s.field.developed) r.showMetal?.(s.nonce)
    r.plate.material.color.setScalar(a ? 1.43 : 0.68)
    return a ? yellow : 0xff3c16
  }
  if (r.knocker) {
    const reply = s.field.reply,
      beat = knockAt(reply, t)
    const genuine = beat?.side === 0
    const hit = genuine ? beat.age : a?.settle ? t - (a.settle - 0.95) : 9
    const leak = s.field.leak > t
    const unlocked = s.keyTurn != null && t - s.keyTurn < 3
    r.knocker.rotation.x = -Math.exp(-Math.max(0, hit) * 6) * Math.abs(Math.sin(hit * 15)) * 1.85
    r.slit.visible = unlocked || leak || !!(reply && t < reply.at + 3.3)
    r.keyhole.material.color.setHex(leak || unlocked ? 0xffd791 : 0x150c07)
    r.shade.visible = r.slit.visible
    if (r.shade.visible) r.slideShade(0.32 * Math.sin((t - (reply?.at ?? s.keyTurn)) * 2.34))
    return genuine && hit < 0.22 ? 0xffedb9 : a && t >= a.ready ? yellow : 0xb12e15
  }
  return 0xff4425
}
