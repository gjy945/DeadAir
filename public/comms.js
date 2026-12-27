import { Voice } from './voice.js'
import { $, notice } from './ui.js'

export class Comms {
  constructor(opt, send, begin, finish) {
    this.send = send
    this.begin = begin
    this.finish = finish
    this.talkers = new Map()
    this.voice = new Voice(opt, notice, (id, status) => this.indicate(id, status))
    this.root = $('radio')
    this.field = $('radioText')
    this.history = $('radioLog')
    this.history.addEventListener('mousedown', (e) => e.preventDefault())
    this.field.addEventListener('blur', () => {
      if (this.open) this.close()
    })
    window.addEventListener('blur', () => this.silence())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.silence()
    })
    window.addEventListener('pagehide', () => this.leave())
  }
  join(m, url) {
    this.leave()
    this.account = m
    this.voice.join(m, url)
    this.field.placeholder = m.solo ? '本机便笺，离开本局后清空' : '发送给全队'
    if (!m.solo) {
      const probe = () => this.send('probe', { at: performance.now() })
      probe()
      this.pulse = setInterval(probe, 1500)
    }
  }
  screen(name) {
    this.screenName = name
    this.root.hidden = !['lobby', 'play', 'bag', 'puzzle', 'pause'].includes(name) || !this.account
    if (this.root.hidden || name === 'pause') this.silence()
    if (!['lobby', 'play'].includes(name)) this.close()
    this.root.dataset.screen = name
    this.stats()
  }
  roster(players) {
    this.players = players
    this.voice.roster(players)
  }
  indicate(id, status) {
    if (!id) {
      $('radioMic').textContent = status
      return
    }
    const clear = () =>
      ($('radioPeers').textContent = [...this.talkers.keys()]
        .map((id) => this.players?.find((p) => p.id === id)?.name || '队友')
        .join('、'))
    const timer = this.talkers.get(id)
    if (timer) clearTimeout(timer)
    this.talkers.set(
      id,
      setTimeout(() => {
        this.talkers.delete(id)
        clear()
      }, 370),
    )
    if (!timer) clear()
  }
  receive(m) {
    if (m.type === 'ack') {
      const rtt = Math.round(performance.now() - m.at)
      if (this.rtt != null)
        this.jitter = Math.round((this.jitter || 0) * 0.65 + Math.abs(this.rtt - rtt) * 0.35)
      this.rtt = rtt
      this.stats()
    } else if (m.type === 'info') notice(m.text)
    else if (m.type === 'chat') this.line(m.id === this.account?.id ? '我' : m.name, m.text)
    else return false
    return true
  }
  stats() {
    const parts = []
    if (this.account && !this.account.solo && this.rtt != null)
      parts.push('往返 ' + this.rtt + ' ms', '波动 ' + (this.jitter ?? '–') + ' ms')
    if (this.fps && this.screenName !== 'lobby') parts.push(this.fps + ' FPS')
    $('radioStats').textContent = parts.join('　')
  }
  frame(ms, tab) {
    if (this.tab !== tab) {
      this.tab = tab
      this.root.classList.toggle('statistics', tab)
    }
    this.since ??= ms
    this.frames = (this.frames || 0) + 1
    if (ms - this.since >= 1000) {
      this.fps = Math.round((1000 * this.frames) / (ms - this.since))
      this.frames = 0
      this.since = ms
      this.stats()
    }
  }
  line(name, text) {
    const row = document.createElement('div'),
      author = document.createElement('b')
    author.textContent = name
    row.append(author, document.createTextNode(text))
    const log = this.history,
      follow = !this.open || log.scrollHeight - log.scrollTop - log.clientHeight < 20
    log.append(row)
    if (log.children.length > 40) log.firstChild.remove()
    const recent = $('radioRecent')
    const preview = row.cloneNode(true)
    if (recent.children.length >= 3) recent.firstChild.remove()
    recent.append(preview)
    preview.addEventListener('animationend', () => preview.remove(), { once: true })
    if (follow) log.scrollTop = log.scrollHeight
  }
  key(e, action) {
    const enter = e.code === 'Enter' || e.code === 'NumpadEnter'
    if (this.open) {
      if (e.isComposing || e.keyCode === 229) return true
      if (enter || e.code === 'Escape') {
        e.preventDefault()
        if (e.repeat) return true
        const text = this.field.value.trim()
        if (enter && text) {
          if (this.account.solo) this.line('便笺', text)
          else this.send('chat', { text })
        }
        this.close()
        this.finish()
      }
      return true
    }
    if (
      !this.account ||
      this.root.hidden ||
      this.screenName === 'pause' ||
      e.isComposing ||
      e.altKey ||
      e.metaKey ||
      e.target.matches?.('input,textarea,select')
    )
      return false
    if (action === 'KeyV' && this.screenName !== 'puzzle') {
      e.preventDefault()
      if (!e.repeat) this.voice.press()
      return true
    }
    if (action !== 'Enter' || !['play', 'lobby'].includes(this.screenName)) return false
    e.preventDefault()
    if (!e.repeat) {
      this.begin()
      this.open = true
      this.root.classList.add('writing')
      this.field.focus({ preventScroll: true })
      this.history.scrollTop = this.history.scrollHeight
    }
    return true
  }
  close() {
    if (!this.open) return
    this.open = false
    this.field.blur()
    this.field.value = ''
    this.root.classList.remove('writing')
    this.history.scrollTop = this.history.scrollHeight
  }
  silence() {
    this.close()
    this.voice.stop()
  }
  leave() {
    this.close()
    this.voice.leave()
    this.account = this.players = this.rtt = this.jitter = this.since = this.fps = null
    this.frames = 0
    clearInterval(this.pulse)
    $('radioRecent').replaceChildren()
    this.tab = false
    for (const timer of this.talkers.values()) clearTimeout(timer)
    this.talkers.clear()
    $('radioPeers').textContent = ''
    this.history.replaceChildren()
    this.root.className = ''
    this.root.hidden = true
  }
}
