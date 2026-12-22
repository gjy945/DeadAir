import { elevation, ledge } from './landing.js'
import { len, move, walkable, jump } from './levels.js'

// 输入按发送顺序留在本机。服务器只回传已处理的编号，从不接受客户端坐标或速度。
export class Prediction {
  sequence = 0
  history = []
  dx = 0
  dz = 0
  input(keys, now) {
    const entry = { ...keys, inputId: ++this.sequence }
    this.history.push({ entry, now })
    if (this.history.length > 240) this.history.shift()
    return entry
  }
  takeOff(map, p, k) {
    if (!jump(map, p, k)) return false
    this.afterJump = this.sequence + 1
    return true
  }
  receive(map, old, q, now, playing) {
    this.dy = this.dx = this.dz = 0
    const next = { ...q, yaw: old.yaw, pitch: old.pitch }
    if (
      !playing ||
      (map.l?.deep && (q.descent > 0 || old.descent > 0 || q.skiff !== old.skiff || q.scooter !== old.scooter)) ||
      q.rappel || old.rappel ||
      q.ascent || old.ascent ||
      q.basket || old.basket ||
      q.transit ||
      old.transit ||
      q.down ||
      q.out ||
      old.down ||
      old.out ||
      q.hidden != null ||
      old.hidden != null ||
      !!q.backstage !== !!old.backstage ||
      (q.relocated || 0) !== (old.relocated || 0) ||
      (!q.frameMove && len(old, q) > 2.6) ||
      !walkable(map, old.x, old.z, 0.24, !!old.low, elevation(old))
    ) {
      this.afterJump = null
      this.history.length = 0
      return next
    }
    // 本地伸手从按键帧开始。旧快照不打断它，房主确认后也不从第一帧重播。
    const reach = old.gesture
    if (reach?.inputId != null && (q.inputId < reach.inputId || q.gesture?.inputId === reach.inputId))
      next.gesture = reach
    const i = this.history.findIndex((h) => h.entry.inputId === q.inputId)
    // 跳跃不等下一个网络包。落地较早时避免被同一次跳跃的旧高度托回空中。
    const pending = this.afterJump != null && (q.inputId || 0) < this.afterJump
    if (!pending) this.afterJump = null
    if (pending || (old.jumps || 0) === (q.jumps || 0)) {
      for (const key of ['baseY', 'lift', 'vy', 'jumps', 'landings', 'launch']) next[key] = old[key]
    }
    next.lean = old.lean
    next.x = old.x
    next.z = old.z
    const target = { ...q }
    if (q.frameMove) {
      // 单人主机和本地共用每个输入的时长。回包携带已实际积分的输入号，
      // 不能把确认过的转向再按网络往返时间走一次。
      if (i < 0 && this.history.length && q.inputId < this.history[0].entry.inputId) return next
      if (i >= 0) this.history.splice(0, i + 1)
      if (pending) return next
      for (const { entry } of this.history) {
        if(map.l?.deep) target.pitch = entry.pitch
        target.yaw = entry.yaw
        if (entry.step > 0) move(map, target, entry, entry.step)
      }
      if (!map.l?.deep && Math.abs(elevation(old) - elevation(target)) > 0.12 && !old.vy && !target.vy) {
        Object.assign(next, {
          x: target.x,
          z: target.z,
          baseY: target.baseY || 0,
          lift: target.lift || 0,
          vy: 0,
        })
        return next
      }
    } else if (i >= 0 && now - this.history[i].now < 350) {
      this.history.splice(0, i)
      // 在服务器位置上重放尚未确认的转向和启停。首个输入约半个物理步已在主机执行。
      let at = Math.max(now - 180, this.history[0].now + 1000 / 60)
      for (const [j, { entry }] of this.history.entries()) {
        const until = this.history[j + 1]?.now ?? now
        if(map.l?.deep) target.pitch = entry.pitch
        target.yaw = entry.yaw
        while (until > at) {
          const step = Math.min(1000 / 30, until - at)
          move(map, target, entry, step / 1000)
          at = Math.min(until, at + 1000 / 30)
        }
      }
    }
    if(map.l?.deep)this.dy=target.baseY-old.baseY
    const distance = len(target, old)
    // 高速跑动容许一个主机步长的相位差，误差超出容差后仅消除超出部分。
    const tolerance = q.frameMove
      ? 0.0001
      : q.gait || old.gait
        ? q.gait === 3 || old.gait === 3
          ? 0.185
          : 0.09
        : 0.001
    if (distance > tolerance) {
      const excess = 1 - tolerance / distance
      this.dx = (target.x - old.x) * excess
      this.dz = (target.z - old.z) * excess
    }
    return next
  }
  advance(map, p, k, dt) {
    // 每个渲染帧只消除一部分误差，按秒限速，禁止跨墙纠偏。
    const startX = p.x,
      startZ = p.z
    move(map, p, k, dt)
    if(map.l?.deep && this.dy && !p.descent && p.baseY<=0){
      const dy=this.dy*(1-Math.exp(-dt*9))
      if(!map.collision(p.x,p.z,p.baseY+dy)){p.baseY=Math.min(0,p.baseY+dy);this.dy-=dy}
    }
    const travel = Math.hypot(p.x - startX, p.z - startZ)
    const d = Math.hypot(this.dx, this.dz)
    if (!d || p.hidden != null || p.out || p.down) return travel
    const a = Math.min(
      1 - Math.exp(-dt * (p.gait ? 4 : 13)),
      (dt * (p.gait ? Math.max(0.27, d * 2) : 1.32)) / d,
    )
    const dx = this.dx * a,
      dz = this.dz * a
    if (
      walkable(map, p.x + dx, p.z + dz, 0.24, p.low && !p.lift, elevation(p)) &&
      (map.space || !p.baseY || ledge(map, p.x + dx, p.z + dz) === p.baseY)
    ) {
      p.x += dx
      p.z += dz
      map.space?.settle(p)
      this.dx -= dx
      this.dz -= dz
    }
    return travel
  }
}

// 远端跟随镜头在两个快照间插值，切人或传送时丢弃上一条轨迹。
export function follow(previous, current, ms) {
  if (
    !previous ||
    previous.id !== current.id ||
    len(previous, current) > 2.6 ||
    current.hidden !== previous.hidden
  )
    return current
  const k = Math.max(0, Math.min(1, ms / (1000 / 15)))
  const q = { ...current }
  for (const field of ['x', 'z', 'lift', 'baseY', 'pitch', 'lean'])
    q[field] = (previous[field] || 0) * (1 - k) + (current[field] || 0) * k
  const d = current.yaw - previous.yaw
  q.yaw = previous.yaw + Math.atan2(Math.sin(d), Math.cos(d)) * k
  return q
}
