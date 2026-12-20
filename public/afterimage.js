// 每一路都是相同走廊的三次曝光。只有一路逐帧逼近，干扰项也可能在末尾贴脸。
export function reel(nonce) {
  const tracks = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [2, 1, 0],
  ]
  let n = (nonce >>> 0) % 24
  for (let i = 3; i > 0; i--) {
    const j = n % (i + 1)
    n = Math.floor(n / (i + 1))
    ;[tracks[i], tracks[j]] = [tracks[j], tracks[i]]
  }
  return tracks
}
export function approaching(track) {
  return track[0] < track[1] && track[1] < track[2]
}
export function inspect(panel, s, overlay, close, audio, send) {
  const strips = reel(s.nonce)
  const names = ['营业厅', '候接厅', '快照室', '退信处']
  let frame = 0,
    pick = -1,
    seen = 0,
    submitting = false
  const html = `<section class="reader">
 <header><div><small>市话局　/　保卫科　　17 OCT 1998</small><h2>四路同步底片</h2></div><span id="filmDanger" role="status">信号接通</span><button data-a="back">Esc　离开</button></header>
 <div class="frames">${names.map((name, i) => `<button class="exposure" aria-pressed="false" data-a="${i + 1}" aria-label="${name}">${strips[i].map((d, f) => `<img src="/roll/${i}-${d}.jpg" alt="" data-frame="${f}">`).join('')}<b>0${i + 1}　${name}</b><span>●</span></button>`).join('')}</div>
 <div class="filmKeys"><button data-a="left" aria-label="前一帧">◀</button>${[0, 1, 2].map((i) => `<button data-a="seek${i}" class="timecode">00:17:0${i * 3}</button>`).join('')}<button data-a="right" aria-label="后一帧">▶</button></div>
 <footer><div><span id="filmNote">三次快门，只有一个影子始终在靠近。</span><small>← → 翻帧　　1 – 4 选择机位</small></div><button data-a="fire" id="filmSend">空格　冲印</button></footer></section>`
  function paint() {
    const cards = document.querySelectorAll('.exposure')
    cards.forEach((card, i) => {
      card.setAttribute('aria-pressed', String(i === pick))
      card.querySelectorAll('img').forEach((el, k) => {
        el.hidden = k !== frame
      })
    })
    document
      .querySelectorAll('.timecode')
      .forEach((el, k) => el.setAttribute('aria-current', String(k === frame)))
    const images = Array.from(document.querySelectorAll('.exposure img:not([hidden])'))
    if (images.length === 4 && images.every((im) => im.naturalWidth > 0)) seen |= 1 << frame
  }
  function press(k) {
    if (submitting) return
    const note = document.getElementById('filmNote')
    if (k === 'fire') {
      if (seen !== 7) {
        note.textContent = '还有底片没有看清。'
        return
      }
      if (pick < 0) {
        note.textContent = '没有选中机位。'
        return
      }
      submitting = true
      document.querySelector('.reader').classList.add('exposing')
      audio.cue('click')
      send('solve', { id: panel.id, value: pick })
      const reader = document.querySelector('.reader')
      setTimeout(() => {
        if (reader.isConnected && submitting) {
          submitting = false
          document.querySelector('.reader').classList.remove('exposing')
        }
      }, 1400)
      return
    }
    if (k === 'left' || k === 'right' || /^seek[0-2]$/.test(k)) {
      frame = k.startsWith('seek') ? Number(k.slice(-1)) : (frame + (k === 'left' ? 2 : 1)) % 3
      audio.play('tape', 0.28, 1.2, 0, 0, 0.17)
    } else if (/^[1-4]$/.test(k)) {
      pick = Number(k) - 1
      audio.tone(485, 0.062, 0.054)
    } else return
    note.textContent = '三次快门，只有一个影子始终在靠近。'
    paint()
  }
  overlay('puzzle', html, press, close, 'darkroom')
  panel.press = press
  panel.reject = () => {
    submitting = false
    document.querySelector('.reader')?.classList.remove('exposing')
    document.getElementById('filmNote').textContent = '废片。门外有动静……'
    pick = -1
    paint()
  }
  panel.warn = (state, p) => {
    const box = document.getElementById('filmDanger')
    if (!box) return
    const danger = [state.enemy, ...state.echoes].some(
      (e) => e.active && e.mode === 'hunt' && Math.hypot(p.x - e.x, p.z - e.z) < 13,
    )
    if (box.dataset.danger === String(danger)) return
    box.dataset.danger = String(danger)
    box.textContent = danger ? '脚步接近　·　可暂离' : '信号接通'
  }
  document.querySelectorAll('.exposure img').forEach((im) =>
    im.addEventListener(
      'load',
      () => {
        if (im.isConnected) paint()
      },
      { once: true },
    ),
  )
  paint()
}
