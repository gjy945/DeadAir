import { buildRooms } from './rooms.js'
import { caseTask } from './cases.js'
// 一层由原始进线厅和三处相关现场拼接。所有端使用相同的整数种子，过门时无需切场景。
const locations = [
  '挂号台|长途候接厅|证件快照室|通宵邮局|分拣大厅|空白地址库|总值班室|退信处',
  '交接间|电缆竖井|模拟交换场|绝缘试验室|载波台|接地母线|测量架|备用总配线架',
  '浅水池|白色拱廊|天井|水下阶梯|深井|弃用浴场|回声廊|无边池',
  '访客停车区|洗车台|东引桥|事故车库|代驾等候室|夜间修理场|禁停区|下行匝道',
  '急诊影像室|药品库|失语治疗室|夜间输液区|儿童病区|放射科|无菌走廊|负压隔离区',
  '人事卷库|缩微胶片室|被删户籍室|声纹比对间|消磁车间|遗失物招领|盲文书库|封存目录',
  '除氧间|红砖检修道|煤渣输送台|排烟管廊|锅炉间|余热井|蒸汽环线|安全泄压室',
  '西楼餐厅|封闭客房区|三层客房|婚宴厅|旧舞厅|洗衣房|无窗客房|员工宿舍',
  '排练厅|声学暗室|道具仓|舞台后巷|放映机房|包厢层|监听室|空座礼堂',
  '城南旧站|待接分机|语音信箱|记忆缓存|失踪者名单|断线机房|夜间查号台|零点病房',
]
const messages = [
  '投币口退回的硬币上刻着明年的日期。|他们接完电话，全都把外套留在了这里。|冲出来的第三张相片上，你已经转过身了。|收件地址是市话局，寄件地址也是。|所有包裹都在轻轻震动。|第七行是你的家庭住址。|昨夜的交班簿上有你的指纹。|她的信一封也没寄出去。',
  '地板下有敲击声，跟你的脚步错开一拍。|别踩红色的线，它会叫。|每次摘机，远端都会多出一部电话。|绝缘手套里面依然很暖。|载波里夹着离站广播。|中性线上有人的脉搏。|指针总朝着有人的方向偏转。|主机柜后面，还有一排主机柜。',
  '水位昨天只到脚踝。|靠墙的脚印一直延伸到天花板。|水下的安全门朝里开。|别看倒影里多出来的那盏灯。|深井里一直有人向上递东西。|储物柜的钥匙还套在手腕上。|水声停下来就该走了。|取样瓶的标签写着十月十七。',
  '别坐上正在预热的车。|雨刷在干玻璃上磨了整夜。|桥的另一头也是负二层。|事故报告上的车牌属于你。|司机从来不问要去哪里。|千斤顶上压着一串公寓钥匙。|车底有一盏手电，已经亮了八年。|收费时间比入场时间早了一分钟。',
  '第三张胸片上有六只手。|每只空瓶都开了同一张处方。|她不会说话，但会用手指敲号码。|瓶里的液体一直在往上流。|护士让我把玻璃弹珠还给她。|片子上，心脏的位置是一部电话。|消毒灯照出了两个人的影子。|门缝下推来一张清醒同意书。',
  '调离人员一栏全部被涂黑。|胶片上的人逐帧转过头来。|你和她之间空着一格。|两种声纹，只有一副喉咙。|抹掉的那一秒总会回来。|门口的雨伞正在滴水。|纸上的凸点是从背面顶出来的。|这一卷没有结束的日期。',
  '第一根管道已经冷了。|有人在墙内用指甲顺着砖缝划。|灰堆里有一截没烧完的磁带。|风机停转后，还能听到吸气声。|表盘上的红线被人往右挪过。|往下看能看见病房的灯。|铜管绕过了同一个房间八次。|余压已经归零，门却越压越紧。',
  '收银机打了两份早餐的单子。|门里面敲的最后一声，来自你背后。|每扇门后都是同一间房。|所有照片都被剪掉了右边的一半。|最后一支曲子没有人点。|白床单下的影子没有跟着风动。|窗帘合起来以后，墙上出现了天光。|她的工牌压在我的枕头下面。',
  '台词本上只写着等一下。|这里连自己的心跳都听不见。|道具电话有一根真正的外线。|有人在幕布后面模仿你的喘息。|胶片在放今天早上的事。|有人为你的每一步鼓掌。|耳机里，她叫我别睡。|散场广播念出了所有失踪者的名字。',
  '那晚我本来应该去接她。|最后一个未接来电来自医院。|留言里的杂音是病床的轮子。|我每次都在同一页醒来。|有一行名字刚刚消失了。|拨号声和监护仪的声音重合了。|她说哥哥，已经到了。|只剩最后一段路。不要回头找我。',
]
const routes = [
  [0, 1, 2, 3, 7, 6, 5, 4],
  [0, 4, 5, 1, 2, 6, 7, 3],
  [0, 4, 5, 6, 7, 3, 2, 1],
  [0, 1, 5, 4, 8, 9, 10, 6],
  [0, 4, 5, 1, 2, 3, 7, 6],
  [0, 1, 2, 6, 5, 4, 8, 9],
]
// 选择相邻的分区中心。最后两种排布包含一段向南折返的侧楼。
const profiles = [
  'counter hall office gallery office stacks hall cells',
  'stacks plant plant cells gallery plant stacks hall',
  'hall cells basin plant basin gallery cells basin',
  'parking plant gallery parking office parking gallery parking',
  'ward stacks cells ward ward plant gallery cells',
  'stacks gallery office cells plant hall stacks stacks',
  'plant gallery plant cells plant hall gallery plant',
  'hall basin cells hall gallery plant cells ward',
  'hall cells stacks gallery plant office cells theatre',
  'gallery counter stacks cells office plant counter ward',
]
const side = [6, 6, 7, 7, 7, 7, 7, 7, 7, 7]
export function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const tones = ['低', '中', '高']
export function task(idx, no) {
  return caseTask(idx, no, locations[idx].split('|')[no], messages[idx].split('|')[no])
}
export function fieldState() {
  return { used: [], work: {} }
}
export function plan(idx, source) {
  const n = side[idx],
    step = 6,
    span = n * step
  const h = source.length,
    w = source[0].length,
    route = routes[idx % routes.length].slice(0, 3)
  const width = w + span * (Math.max(...route.map((i) => i % 4)) + 1),
    height = span * (1 + Math.floor(Math.max(...route) / 4)) + 1
  const floor = Array.from({ length: height }, () => Array(width).fill('#'))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) floor[y][x] = source[y][x] === 'X' ? 'G' : source[y][x]
  const zones = [],
    gates = [],
    markers = [],
    field = new Map()
  const r = rng(0x7114 + idx * 359978)
  const int = (k) => Math.floor(r() * k)
  function rect(x0, y0, x1, y1, c = '.') {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) floor[y][x] = c
  }
  const line = (x, y, x2, y2) => rect(Math.min(x, x2), Math.min(y, y2), Math.max(x, x2), Math.max(y, y2))
  const delta = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]
  const address = (v) => ({ x: w - 1 + (v % 4) * span, y: Math.floor(v / 4) * span })
  const entryY = source
    .map((row, j) => (row[w - 2] === '.' ? j : 0))
    .filter(Boolean)
    .sort((a, b) => Math.abs(a - h / 2) - Math.abs(b - h / 2))[0]
  for (let z = 0; z < route.length; z++) {
    const slot = route[z],
      { x, y } = address(slot),
      style = profiles[idx].split(' ')[z]
    const zone = { x, y, span, slot, no: z, style, task: task(idx, z), sites: [] }
    zones.push(zone)
    const center = (i, j) => [x + 3 + i * step, y + 3 + j * step]
    const cells = Array.from({ length: n * n }, (_, index) => {
      const i = index % n,
        j = Math.floor(index / n),
        [u, v] = center(i, j)
      const room = style === 'hall' || style === 'parking' || style === 'basin' || style === 'theatre'
      const rx = room || style === 'stacks' || r() < 0.64 ? 2 : 1,
        ry = room || r() < 0.49 ? 2 : 1
      rect(u - rx, v - ry, u + rx, v + ry)
      if (style === 'gallery' && j % 3 === 1) rect(u - 2, v - 1, u + 2, v + 1)
      return { i, j, u, v, index }
    })
    // 随机生成树确保每个房间可达，再开横向回路、长廊和柱厅。长直线与横向开口随建筑用途变化。
    const edges = [],
      group = cells.map((c) => c.index)
    function root(i) {
      while (group[i] !== i) {
        group[i] = group[group[i]]
        i = group[i]
      }
      return i
    }
    for (const p of cells) {
      for (const [di, dj] of delta.slice(0, 2)) {
        if (p.i + di >= n || p.j + dj >= n) continue
        const q = cells[p.index + di + dj * n]
        const arterial = (di && p.j % 4 === 1) || (dj && p.i % 4 === 2)
        const along = ['stacks', 'gallery', 'ward', 'cells'].includes(style) ? di : style === 'plant' ? dj : 0
        edges.push({ p, q, di, arterial, cost: r() - (arterial ? 0.19 : 0) - along * 0.16 })
      }
    }
    for (const { p, q, di, arterial } of edges.sort((a, b) => a.cost - b.cost)) {
      const a = root(p.index),
        b = root(q.index)
      if (a === b && r() > (arterial ? 0.56 : 0.22)) continue
      group[b] = a
      const wide = ['parking', 'hall', 'basin', 'theatre'].includes(style)
      const d = wide && r() < 0.49 ? 2 : arterial || r() < 0.3 ? 1 : 0
      if (di) rect(p.u, p.v - d, q.u, q.v + d)
      else rect(p.u - d, p.v, p.u + d, q.v)
    }
    const palette = {
      plant: 'ROPR',
      basin: 'OPOP',
      ward: 'BBTP',
      cells: 'TPTP',
      office: 'TTPT',
      stacks: 'RRPR',
      gallery: 'PTPP',
      counter: 'TTTP',
      hall: 'PTPT',
      parking: 'PPKP',
      theatre: 'AAAP',
    }
    for (const p of cells) {
      const { u, v } = p,
        ob = palette[style] || 'P'
      if (r() > 0.78) continue
      const dx = r() < 0.5 ? -1 : 1,
        dy = r() < 0.5 ? -1 : 1
      let c = ob[int(ob.length)]
      if (idx === 2) c = 'PPO'[int(3)]
      if (idx === 0 && c !== 'P' && r() < 0.84) c = 'P'
      if (idx === 5 && c === 'P' && r() < 0.67) c = 'R'
      if (idx === 9 && c !== 'P') c = 'P'
      if (c === 'K') {
        // 车体跨两格。保留列间和每间房的中心通道。
        if (floor[v + dy][u + 2 * dx] === '.') floor[v + dy][u + dx] = floor[v + dy][u + 2 * dx] = 'K'
      } else floor[v + dy][u + dx] = c
    }
    zone.cells = cells
  }
  // 各区相接处只有一扇可开启的卷闸，宽度固定为一格。所有连接都能双向步行。
  for (const z of zones) {
    const prev = zones[z.no - 1],
      { x, y } = z
    const dx = prev ? Math.sign(x - prev.x) : 1,
      dz = prev ? Math.sign(y - prev.y) : 0
    const offset = 3 + 6 * (1 + int(n - 2))
    const i = dx ? x + (dx < 0 ? span : 0) : x + offset
    const j = prev ? (dz ? y + (dz < 0 ? span : 0) : y + offset) : entryY
    const gate = { i, j, dx, dz, no: z.no, name: z.task.name }
    z.gate = gate
    gates.push(gate)
    if (prev) {
      line(i - dx * 3, j - dz * 3, i + dx * 3, j + dz * 3)
      prev.next = gate
    } else {
      const v = 3 + 6 * Math.round((j - 3) / 6)
      line(i, j, i + 3, j)
      line(i + 3, j, i + 3, v)
    }
  }
  const around = (x, y) => delta.some(([dx, dy]) => floor[y + dy][x + dx] === '#')
  const restricted = (i, j) => gates.some((g) => Math.abs(g.i - i) + Math.abs(g.j - j) < 4)
  for (const z of zones) {
    const { x, y, task: t } = z
    const options = [],
      used = []
    for (let v = y + 2; v < y + span - 1; v++)
      for (let u = x + 2; u < x + span - 1; u++) {
        if (floor[v][u] === '.' && around(u, v) && !restricted(u, v)) options.push({ i: u, j: v })
      }
    function take(i, j, letter, min = 6) {
      let result,
        score = Infinity
      for (const p of options) {
        if (floor[p.j][p.i] !== '.' || used.some((q) => Math.abs(q.i - p.i) + Math.abs(q.j - p.j) < min))
          continue
        const dist = (p.i - i) ** 2 + (p.j - j) ** 2 + r() * 14
        if (dist < score) {
          score = dist
          result = p
        }
      }
      if (!result) throw Error('没有可安装的墙面')
      used.push(result)
      floor[result.j][result.i] = letter
      return result
    }
    // 从分区门对面的两翼开始散布，保留可供玩家自己规划的环路。
    const xo = z.gate.i - x < span / 2 ? 1 : 0,
      yo = z.gate.j - y < span / 2 ? 1 : 0
    const corners = [
      [xo, yo],
      [1 - xo, yo],
      [xo, 1 - yo],
      [1 - xo, 1 - yo],
    ]
    if (int(2)) [corners[1], corners[2]] = [corners[2], corners[1]]
    for (let k = 0; k < t.labels.length; k++) {
      const [u, v] = corners[k]
      const p = take(x + (u ? 0.75 : 0.25) * span, y + (v ? 0.75 : 0.25) * span, 'J')
      field.set(p.j * width + p.i, { sector: z.no, site: k, label: t.labels[k], s: 'Z' + z.no + '-' + k })
    }
    if (z.no === zones.length - 1)
      take(x + (1 - xo * 0.79 - 0.11) * span, y + (1 - yo * 0.79 - 0.11) * span, 'X')
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        take(x + ((a + 0.45 + r() * 0.18) * span) / 3, y + ((b + 0.4 + r() * 0.25) * span) / 3, 'H', 4)
      }
    for (const cell of z.cells)
      if ((cell.i % 3 === 1 && cell.j % 3 === 1) || (cell.i === 0 && cell.j === 0))
        markers.push({ i: cell.u, j: cell.v, zone: z.no, name: t.name, style: z.style })
    // 在装置定位之后打通偏轴视线。只移除内墙，保留墙垛、卷闸、装置背板和原有通路。
    if (idx !== 0) {
      const wide = ['parking', 'hall', 'basin', 'theatre'].includes(z.style)
      const bays = rng(8317 + idx * 137 + z.no * 41)
      for (const { u, v, i, j } of z.cells) {
        if (i >= n - 1 || j >= n - 1 || bays() > 0.41) continue
        const horizontal = bays() < 0.5
        const offset = bays() < 0.5 ? 1 : -1
        const depth = wide ? 1 : 2
        for (let along = 3 - depth; along <= 3 + depth; along++)
          for (let side = 0; side <= (wide ? 2 : 1); side++) {
            const a = u + (horizontal ? along : side * offset),
              b = v + (horizontal ? side * offset : along)
            if (floor[b][a] !== '#' || restricted(a, b)) continue
            if (delta.some(([dx, dy]) => 'XHJG'.includes(floor[b + dy][a + dx]))) continue
            floor[b][a] = '.'
          }
      }
    }
    delete z.cells
  }
  // 个别家具贴住死角会隔出无法站人的窄格，封掉这些缝隙。
  const frontier = [
    [...source.find((v) => v.includes('S'))].indexOf('S'),
    source.findIndex((v) => v.includes('S')),
  ]
  const seen = new Uint8Array(width * height)
  seen[frontier[1] * width + frontier[0]] = 1
  for (let k = 0; k < frontier.length; k += 2) {
    for (const [a, b] of delta) {
      const i = frontier[k] + a,
        j = frontier[k + 1] + b,
        key = j * width + i
      if (seen[key] || '#PRTOKBAV'.includes(floor[j][i])) continue
      seen[key] = 1
      frontier.push(i, j)
    }
  }
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      if (!seen[j * width + i] && floor[j][i] === '.') floor[j][i] = '#'
      if (!seen[j * width + i] && 'XJHGDS12345'.includes(floor[j][i]))
        throw Error('分区未连接 ' + idx + ' ' + i + ',' + j)
    }
  return {
    ...buildRooms(idx, floor),
    grid: floor.map((row) => row.join('')),
    gates,
    zones,
    markers,
    field,
    span,
    core: { w, h },
  }
}

// 只保存最近一次交互及分区进度，不持久化玩家坐标或怪物目标。
export function record(state, id = state.host) {
  const { s, level, t, elapsed, deaths } = state
  const { stage, done, anchor, power, clocks, nonce, field, deadline } = s
  const { used } = field
  return {
    rev: 4,
    ...(state.continuous && s.sewer ? { sewer:{time:Math.floor(s.sewer.time),dry:s.sewer.dry,tool:s.sewer.tool,beat:s.sewer.beat,ride:s.sewer.launch==null?0:s.sewer.time-s.sewer.launch} } : {}),
    ...(state.continuous && s.springs ? { springs:{time:Math.floor(s.springs.time),charge:s.springs.charge,exposure:s.springs.exposure} } : {}),
    ...(state.continuous && s.garden ? { garden:{time:Math.floor(s.garden.time),dew:s.garden.dew,water:s.garden.water} } : {}),
    ...(state.continuous && s.karst ? { karst:{time:Math.floor(s.karst.time)} } : {}),
    ...(state.continuous && s.deep ? { deep:{time:Math.floor(s.deep.time)} } : {}),
    ...(state.continuous && s.island ? { island: { time:Math.floor(s.island.time), reply:s.island.reply.slice(), angle:s.island.angle } } : {}),
    ...(state.continuous && s.coast ? { coast: { time: Math.floor(s.coast.time), doors:s.coast.doors, reply:s.coast.reply.slice(), reel:s.coast.reel.slice(), angle:s.coast.angle } } : {}),
    ...(state.continuous && s.court ? { court: { time: Math.floor(s.court.time), open: s.court.open, dial: s.court.dial, lights: s.court.lights } } : {}),
    ...(state.continuous && s.aerie ? { aerie: { time: Math.floor(s.aerie.time), beats: s.aerie.beats } } : {}),
    ...(state.continuous && s.summit ? { summit: { time: Math.floor(s.summit.time), dial: s.summit.dial, disturbed: s.summit.disturbed } } : {}),
    ...(state.continuous && s.desert ? { desert: { time: Math.floor(s.desert.time), water:s.desert.water, big:s.desert.big,small:s.desert.small,stamp:s.desert.stamp,stars:s.desert.stars } } : {}),
    ...(state.continuous && s.airport ? { airport: { lost: s.airport.time >= 280, count: Math.ceil(s.airport.count) } } : {}),
    ...(state.continuous && s.town ? { town: { doors: [...s.town.doors], track: s.town.track } } : {}),
    ...(state.continuous && s.farm ? { farm: { shed: s.farm.shed, vane: s.farm.vane } } : {}),
    ...(state.continuous && s.road
      ? { road: Math.min(27000, Math.floor(s.road.distance / 1500) * 1500) }
      : {}),
    ...(level === 3 && s.repair ? { repair: s.repair } : {}),
    ...(state.continuous ? { continuous: true } : {}),
    ...(state.continuous && (level === 10 || level === 11 || level === 12 || level === 13)
      ? {
          shift: {
            ...(s.film ? {film:{site:s.film.site,shade:s.film.shade}} : {}),
            ...(s.freight ? { freight: { distance: s.freight.distance, stop: s.freight.stop } } : {}),
            empty: s.empty,
            open: s.open,
            blackout: s.blackout,
            cut: s.nextCut - t,
          },
        }
      : {}),
    ...(s.escape ? { escape: s.escape.step } : {}),
    ...(s.redial != null ? { redial: s.redial } : {}),
    kit: state.players
      ?.filter((p) => p.id === id)
      .map(({ bag, slot, taken, spectator }) => {
        const copy = bag?.slice()
        if (spectator && copy) for (const o of s.drops || []) if (o.owner === id) copy[o.slot] = o.kind
        return { bag: copy, slot, taken }
      })[0],
    waiting: s.waiting,
    charge: Math.max(0, (s.charge || 0) - t),
    doors: s.doors,
    level,
    stage,
    anchor,
    nonce,
    elapsed,
    deaths,
    done,
    power,
    clocks,
    field: {
      used: [...used],
      ...(field.plugs ? { plugs: [...field.plugs] } : {}),
      ...(field.developed ? { developed: true } : {}),
      ...(field.latched ? { latched: true } : {}),
      ...(field.exposed ? { exposed: true } : {}),
    },
    remaining: Math.max(0, deadline - t),
  }
}
