import * as T from './vendor/three.module.min.js'

// 只给固定在模型表面的印刷品用。零件与阴影、遮挡和透视都由同一个场景绘制。
const plate = new T.PlaneGeometry()
export function print(tools, id, x, y, z, width, height, turn = 0, rx = 0, rz = 0) {
  tools.mesh(plate, x, y, z, width, height, 1, 0xffffff, turn, rz, rx, { print: id })
}
export function press(ultra) {
  const canvas = document.createElement('canvas'),
    size = ultra ? 512 : 256
  canvas.width = canvas.height = size * 4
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
  for (let id = 0; id < 16; id++) {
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
    if (id === 0 || id === 1) {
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
  vec2 samplePoint=(vec2(mod(sheet,4.),3.-floor(sheet*.25))+.014+.972*uv)*.25;
  float oxide=texture2D(oxideTex,pos.xy*1.71+pos.z*.56).g;
  float wear=texture2D(oxideTex,pos.xz*.27+uv*vec2(.54,.236)).r;
  float sides=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  vec3 ink=texture2D(armTex,samplePoint).rgb;
  bool glass=sheet<1.5||sheet==3.;
  bool plate=sheet==2.||sheet==12.||sheet==14.;
  albedo=ink*(.77+.36*oxide+.11*wear);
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
