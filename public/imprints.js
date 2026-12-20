import * as T from './vendor/three.module.min.js'

// 只给固定在模型表面的印刷品用。零件与阴影、遮挡和透视都由同一个场景绘制。
const plate = new T.PlaneGeometry()
export function print(tools, id, x, y, z, width, height, turn = 0, rx = 0, rz = 0) {
  tools.mesh(plate, x, y, z, width, height, 1, 0xffffff, turn, rz, rx, { print: id })
}
export function press(ultra) {
  const canvas = document.createElement('canvas'),
    size = ultra ? 512 : 256
  canvas.width = size * 4
  canvas.height = size * 5
  const c = canvas.getContext('2d')
  c.scale(size / 512, size / 512)
  const ink = '#28261f',
    rust = '#8a3e26'
  const rect = (x, y, w, h, col = ink) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  const text = (value, x, y, height, col = ink, w = 445) => {
    c.font = 'bold ' + height + 'px "SimSun","Noto Serif CJK SC",serif'
    c.fillStyle = col
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(value, x, y, w)
  }
  const line = (x, y, a, b, w, col = ink) => {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke()
  }
  for (let id = 0; id < 20; id++) {
    c.save()
    c.translate((id % 4) * 512, Math.floor(id / 4) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    const dark = id === 2 || id === 12 || id === 14
    rect(
      0,
      0,
      512,
      512,
      dark ? '#303432' : id < 2 ? '#e3dac0' : ['#dcc699', '#d4c5a3', '#cfb893', '#d6cdb0'][id % 4],
    )
    if (id === 19) {
      // 票根是装饰，座次和验票时间都已经被撕掉。
      rect(0, 0, 512, 512, '#d8be9b')
      for (const inset of [19, 28]) {
        c.strokeStyle = rust
        c.lineWidth = 4
        c.strokeRect(inset, inset, 512 - 2 * inset, 512 - 2 * inset)
      }
      for (let n = 0; n < 22; n++) rect(407, 33 + n * 21, 3, 10, rust)
      text('工 人 文 化 宫', 219, 108, 57, rust, 354)
      text('入 场 券', 219, 255, 108, rust, 347)
      text('当　日　有　效', 219, 407, 37, rust)
      for (let k = 0; k < 2; k++) text('副券'[k], 443, 194 + k * 112, 43, rust)
    } else if (id >= 16) {
      const carbon = id === 17
      const pen = carbon ? '#555f74' : '#51493e'
      const rule = carbon ? '#727886' : '#937663'
      rect(0, 0, 512, 512, carbon ? '#b8c1be' : id === 16 ? '#d7cbb1' : '#dfcb9e')
      text(['夜 班 交 接 记 录', '市 内 通 话 记 录', '住 宿 登 记 表'][id - 16], 255, 44, 29, pen)
      text('一九九八年十月', 121, 79, 14, pen)
      text(carbon ? '第二联　存根' : '值班室　留存', 392, 79, 14, pen)
      for (let r = 0; r <= 15; r++) line(39, 96 + r * 23, 473, 96 + r * 23, r === 0 || r === 15 ? 2 : 1, rule)
      for (const x of [39, 132, 215, 402, 473]) line(x, 96, x, 441, 1.35, rule)
      for (const [i, label] of ['时间', '经办', '摘　　　　　要', '签字'].entries())
        text(label, [86, 174, 309, 437][i], 107, 13, pen)
      c.save()
      c.globalAlpha = 0.65
      for (let k = 0; k < 10; k++) {
        const y = 132 + k * 23
        const phase = id * 27 + k * 13
        if (Math.sin(phase) < -0.74) continue
        text(k < 6 ? '夜班' : '早班', 82, y, 12, pen)
        for (const [x, count] of [
          [151, 7],
          [235, Math.round(22 + 11 * Math.sin(phase))],
          [416, 6],
        ]) {
          c.beginPath()
          c.moveTo(x, y)
          for (let n = 0; n < count; n++) {
            const dx = x + 4.2 * n
            c.quadraticCurveTo(
              dx + 9,
              y - 11 * Math.cos(n + phase),
              dx - 3 * Math.sin(phase + n),
              y + 7 * Math.sin(phase * 2.4 + n * 5.2),
            )
          }
          c.lineWidth = 1.35
          c.strokeStyle = pen
          c.stroke()
        }
      }
      if (!carbon) {
        c.translate(377, 374)
        c.rotate(-0.28)
        c.strokeStyle = rust
        c.lineWidth = 3
        c.strokeRect(-60, -22, 120, 44)
        text('已 核 对', 0, 0, 26, rust)
      }
      c.restore()
    } else if (id === 0 || id === 1) {
      // 指针单独建模，表盘沿 100° 展开。下部留出机械调零螺钉位置。
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40 - 0.5) * 1.74
        const long = i % 5 === 0
        const x = Math.sin(a),
          y = -Math.cos(a)
        const r = long ? 184 : 200
        line(256 + x * r, 353 + y * r, 256 + x * 222, 353 + y * 222, long ? 4 : 2, i > 33 ? rust : ink)
        if (long) text(String(i * (id === 0 ? 10 : 2)), 256 + x * 257, 353 + y * 257, 26, i > 33 ? rust : ink)
      }
      text(id ? 'A' : 'V', 256, 269, 64)
      text('沪制　 ６５Ｃ５　 ２.５', 256, 435, 22)
      line(180, 395, 332, 395, 2)
    } else if (id === 2 || id === 12 || id === 14) {
      const bright = '#d8cda9'
      const copy =
        id === 2
          ? ['交流配电屏', 'PGL - 1　 380 V', '市电器设备厂']
          : id === 12
            ? ['压 缩 空 气', '工作压力　0.8 MPa', '特种设备检验']
            : ['循 环 过 滤', '制造编号　７０６８', '第二水泵厂']
      text(copy[0], 256, 105, 101, bright)
      for (let k = 0; k < 4; k++) rect(22, 186 + 88 * k, 468, 5, bright)
      text(copy[1], 256, 235, 61, bright)
      text(copy[2], 256, 322, 61, bright)
      text('一 九 八 七 年', 256, 409, 54, bright)
    } else if (id === 3) {
      for (let i = 0; i < 51; i++) {
        const a = (i / 50 - 0.5) * 4.7,
          x = Math.sin(a),
          y = -Math.cos(a)
        const r = i % 5 ? 183 : 166
        line(256 + x * r, 256 + y * r, 256 + x * 201, 256 + y * 201, i % 5 ? 2 : 5, i > 39 ? rust : ink)
        if (i % 10 === 0) text((i * 0.02).toFixed(1), 256 + x * 132, 256 + y * 132, 30)
      }
      text('MPa', 256, 209, 30)
      text('沪制', 256, 352, 24)
    } else if (id === 13) {
      text('住 院 记 录', 256, 50, 44)
      rect(28, 91, 454, 4)
      for (let i = 0; i < 14; i++) rect(28, 116 + i * 25, 454, 2)
      for (let i = 0; i < 5; i++) rect(28 + i * 113, 116, 2, 326)
      text('护理科', 365, 468, 26, rust)
      c.beginPath()
      c.ellipse(134, 217, 65, 31, -0.39, 0, Math.PI * 2)
      c.strokeStyle = rust
      c.lineWidth = 3
      c.stroke()
    } else if (id === 15) {
      text('救　生', 256, 149, 151, rust)
      rect(44, 261, 424, 13, rust)
      text('游 泳 馆', 256, 380, 104)
    } else {
      const titles = [
        '市话局　值班表',
        '外线检修记录',
        '总机　交接簿',
        '设备履历册',
        '住院档案',
        '收费存根',
        '音像资料',
        '电话录音带',
      ]
      const k = id - 4
      text(titles[k], 256, 96, 104)
      for (const y of [185, 193, 347, 449]) rect(22, y, 468, 5)
      rect(172, 185, 5, 269)
      text('卷号', 94, 271, 76)
      text(String(807 + k * 21), 312, 271, 114, ink, 188)
      text('年度', 94, 397, 58)
      text('一九九' + ['〇', '一', '二', '三', '四', '五', '六', '七'][k], 316, 398, 59)
      c.translate(421, 318)
      c.rotate(-0.27)
      c.strokeStyle = rust
      c.lineWidth = 6
      c.strokeRect(-67, -52, 134, 103)
      text('封存', 0, 4, 58, rust, 121)
    }
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.anisotropy = 8
  return tex
}

export const printShader = `
if(kind==3 && vUv.y>9.5){
  float sheet=floor(vUv.x*.5);
  vec2 uv=clamp(vec2(vUv.x-sheet*2.,vUv.y-10.),0.,1.);
  vec2 samplePoint=(vec2(mod(sheet,4.),4.-floor(sheet*.25))+.014+.972*uv)/vec2(4.,5.);
  float oxide=texture2D(oxideTex,pos.xy*1.71+pos.z*.56).g;
  float wear=texture2D(oxideTex,pos.xz*.27+uv*vec2(.54,.236)).r;
  float sides=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  vec3 ink=texture2D(armTex,samplePoint).rgb;
  bool glass=sheet<1.5||sheet==3.;
  bool plate=sheet==2.||sheet==12.||sheet==14.;
  albedo=ink*base*(.77+.36*oxide+.11*wear);
  float edge=1.-smoothstep(.002,.048+.081*wear,sides);
  albedo*=1.-vec3(.12,.18,.31)*edge;
  albedo=mix(albedo,vec3(.34,.276,.195),.26*smoothstep(.51,.923,wear+edge*.33));
  contact=.94-.24*edge;
  metal=plate?.47:0.;
  rough=glass?.167+.183*oxide:plate?.32+.32*oxide:.879;
  gloss=glass?.311:plate?.177:.011;
  n=normalize(norm);
}
`
