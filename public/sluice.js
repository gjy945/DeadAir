// 两只挂钩离支点一格、两格。只抽取有唯一配重组合的刻度。
export const masses = [2, 3, 5, 7, 11]
export function torque(a, b) {
  return (masses[a] || 0) + 2 * (masses[b] || 0)
}
const marks = []
for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) marks.push(torque(a, b))
const unique = marks.filter((v) => marks.indexOf(v) === marks.lastIndexOf(v))
export const pressure = (nonce) => unique[(nonce >>> 0) % unique.length]
export function balanced(nonce, value) {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value[0] !== value[1] &&
    value.every((k) => Number.isInteger(k) && k >= 0 && k < 5) &&
    torque(...value) === pressure(nonce)
  )
}

export function sluice(panel, s, overlay, close, audio, send) {
  const target = pressure(s.nonce)
  let selected = [null, null],
    busy = false
  const ticks = Array.from({ length: 31 }, (_, i) => {
    const major = i % 5 === 0
    return (
      '<g transform="rotate(' +
      (-120 + i * 8) +
      ' 155 155)"><path d="M155 25v' +
      (major ? 17 : 8) +
      '" stroke="#31342b" stroke-width="' +
      (major ? 3 : 1.5) +
      '"/>' +
      (major
        ? '<text x="155" y="59" text-anchor="middle" font-size="15" font-weight="bold">' + i + '</text>'
        : '') +
      '</g>'
    )
  }).join('')
  const plate = `<section class="sluice">
    <header><span>白色拱廊　/　回水泵站</span><b id="floodWarn">旁通已锁</b><button data-a="back">Esc　松手</button></header>
    <div class="balance"><div class="gauge">
    <svg viewBox="0 0 310 310" role="img" aria-label="压力表，红色标线 ${target}">
    ${ticks}<g transform="rotate(${-120 + 8 * target} 155 155)"><path fill="#a42718" d="M148 15h14l-7 26Z"/><path stroke="#a42718" stroke-width="3" d="M155 18v66"/></g>
    <text x="155" y="99" text-anchor="middle" font-size="11" letter-spacing="3">衡力表</text>
    <text x="155" y="220" text-anchor="middle" font-size="12" fill="#673e27">kgf · m</text>
    <g id="arm"><path fill="#262723" d="M155 26l5 122 5 35h-20l5-35Z"/><circle cx="155" cy="155" r="11" fill="#48483e"/><circle cx="155" cy="155" r="6" fill="#a5814d"/></g></svg>
    </div><div class="balanceRight"><small>HYDRAULIC　/　NO. 037</small><h2>浮闸配重</h2>
    <div class="beam"><i></i><b>1 m</b><b>2 m</b></div>
    <div class="hooks"><span></span><span></span></div>
    <div class="load"><span id="reading">0</span> / <b>${target}</b>　kgf · m</div></div></div>
    <div class="weights">${masses.map((mass, i) => `<button data-a="${i + 1}" aria-label="${mass} 公斤"><kbd>${i + 1}</kbd><strong>${mass}</strong> kg</button>`).join('')}</div>
    <footer><div><span id="scaleNote">同样的铁，挂在远端更沉。</span><small>1 – 5 挂上或取下　　R 清空</small></div><button data-a="fire">空格　落闸</button></footer></section>`
  function paint() {
    const load = torque(...selected)
    const q = (k) => document.querySelector(k)
    q('#arm').style.transform = 'rotate(' + (-120 + load * 8) + 'deg)'
    q('#reading').textContent = load
    document.querySelectorAll('.hooks span').forEach((el, i) => {
      el.textContent = selected[i] == null ? '' : masses[selected[i]] + ' kg'
    })
    document
      .querySelectorAll('.weights button')
      .forEach((el, i) => el.setAttribute('aria-pressed', String(selected.includes(i))))
  }
  function press(key) {
    if (busy) return
    const note = document.getElementById('scaleNote')
    if (key === 'fire') {
      if (selected.includes(null)) {
        note.textContent = '还有一只空钩。'
        return
      }
      busy = true
      const room = note.closest('.sluice')
      room.classList.add('locking')
      audio.cue('valve')
      send('solve', { id: panel.id, value: selected })
      setTimeout(() => {
        if (room.isConnected) {
          busy = false
          room.classList.remove('locking')
        }
      }, 950)
      return
    }
    if (key === 'reset') selected = [null, null]
    else if (/^[1-5]$/.test(key)) {
      const k = Number(key) - 1
      if (selected.includes(k)) selected[selected.indexOf(k)] = null
      else if (selected.includes(null)) selected[selected.indexOf(null)] = k
      else {
        note.textContent = '两钩已满。先取下一块铁。'
        return
      }
    } else return
    note.textContent = '同样的铁，挂在远端更沉。'
    audio.play('metal', 0.33, 1.14 - selected.filter((k) => k != null).length * 0.15)
    paint()
  }
  overlay('puzzle', plate, press, close, 'floodroom')
  panel.press = press
  panel.reject = () => {
    document.getElementById('scaleNote').textContent = '闸门弹开了。水下有动静。'
  }
  panel.warn = (state, p) => {
    const closeBy = [state.enemy, ...state.echoes].some(
      (e) => e.active && e.mode === 'hunt' && Math.hypot(e.x - p.x, e.z - p.z) < 14,
    )
    const el = document.getElementById('floodWarn')
    if (el && el.dataset.near !== String(closeBy)) {
      el.dataset.near = String(closeBy)
      el.textContent = closeBy ? '水声逼近' : '旁通已锁'
    }
  }
  paint()
}
