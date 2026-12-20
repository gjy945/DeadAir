// 从实测日志生成可复核的统计，不把房间号、IP 和内部临时目录带进发行包。
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { layout } from '../public/levels.js'
import { layers } from '../public/layers.js'
import { noteSites } from '../public/notices.js'
const raw = (file) => readFileSync('.work/' + file, 'utf8').trim()
const lines = (file) => raw(file).split('\n')
const json = (file) => JSON.parse(raw(file))
const final = process.argv.includes('--final')
const period = (seconds) => {
  const n = Math.round(seconds)
  const hours = Math.floor(n / 3600),
    minutes = Math.floor((n % 3600) / 60),
    rest = n % 60
  return [hours && hours + ' 小时', minutes && minutes + ' 分', (rest || !n) && rest + ' 秒']
    .filter(Boolean)
    .join(' ')
}
const total = (a, f) => a.reduce((sum, b) => sum + f(b), 0)
const average = (a, f) => total(a, f) / a.length
const group = [1, 2, 3, 4].map((n) => {
  const normal = [1717, 1998, 2006].map((seed) => json('edition2/main-' + seed + '-' + n + '.json'))
  const fast = json('edition2/fast-1717-' + n + '.json')
  for (const event of [...normal, fast]) {
    assert.equal(event.levels.length, 10)
    assert.deepEqual(
      event.levels.map((q) => q.level),
      layers.map((l) => l.number),
    )
    assert.equal(event.players, n)
  }
  return { n, normal, fast }
})
const all = group.flatMap((g) => g.normal)
const ranges = (x) =>
  period(Math.min(...x.map((e) => e.seconds))) + ' 至 ' + period(Math.max(...x.map((e) => e.seconds)))
const timing = [
  '| 玩家 | 平均用时 | 平均每人步行 | 人均倒地 | 每局救援总数 | 熟路冲刺一次 |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...group.map(({ n, normal, fast }) => {
    const mean = (f) => average(normal, f)
    const km = mean((q) => total(q.levels, (l) => average(l.meters, (x) => x))) / 1000
    return (
      '| ' +
      n +
      ' 人 | ' +
      period(mean((q) => q.seconds)) +
      ' | ' +
      km.toFixed(2) +
      ' 公里 | ' +
      (mean((q) => q.caught) / n).toFixed(1) +
      ' | ' +
      mean((q) => q.revives).toFixed(1) +
      ' | ' +
      period(fast.seconds) +
      ' |'
    )
  }),
]
const maps = layers.map((l, idx) => {
  const m = layout(idx)
  const sheets = noteSites(m)
  const data = all.map((q) => q.levels[idx])
  return {
    level: l.label,
    walkable: m.paths.length,
    orders: sheets.length,
    seconds: Math.round(average(data, (q) => q.seconds)),
    meters: Math.round(average(data, (q) => average(q.meters, (x) => x))),
  }
})
const floor = [
  '| 实际层级 | 可通行格 | 场内交班单及副本 | 平均用时 | 平均每人步行 |',
  '| --- | ---: | ---: | ---: | ---: |',
  ...maps.map(
    (m) =>
      '| ' +
      m.level +
      ' | ' +
      m.walkable +
      ' | ' +
      m.orders +
      ' | ' +
      (m.seconds / 60).toFixed(1) +
      ' 分钟 | ' +
      m.meters +
      ' 米 |',
  ),
]
const gpuFile = existsSync('.work/profile-release.jsonl') ? 'profile-release.jsonl' : 'profile-v2.jsonl'
const [card, ...render] = lines(gpuFile).map(JSON.parse)
assert.equal(render.length, 10)
const firstRoute = lines('run-traverse.log')
  .filter((x) => x.startsWith('{'))
  .map(JSON.parse)
const newRoute = existsSync('.work/traverse-final.log')
  ? lines('traverse-final.log')
      .filter((s) => s.startsWith('{'))
      .map(JSON.parse)
  : []
const route = newRoute.length === 10 ? newRoute : firstRoute
assert.equal(firstRoute.length, 10)
assert.equal(route.length, 10)
for (const [i, r] of route.entries()) {
  assert.equal(r.name, layers[i].label)
  assert.equal(r.idx, i)
  assert.equal(r.meters, firstRoute[i].meters)
  assert.equal(r.count, firstRoute[i].count)
  assert.ok(r.drawnSheets > 0)
  assert.equal(r.missing, 0)
  assert.equal(r.noWorker, 0)
}
const fixed = lines('traverse-fix.log')
  .filter((x) => x.startsWith('{'))
  .map(JSON.parse)
const latest = existsSync('.work/trace-uniform.log')
  ? lines('trace-uniform.log')
      .filter((x) => x.startsWith('{'))
      .map(JSON.parse)
  : []
const perf = [
  '| 层级 | 单人原分辨率 | 单人 80% | 多人同屏压力 | 连续跨区 | 跨区帧间隔 P95 | 近处分块遗漏 |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...render.map(({ level, samples }, i) => {
    const query = (name) => samples.find((s) => s.mode === name)?.fps.toFixed(1) || '—'
    return (
      '| ' +
      level +
      ' | ' +
      query('solo-1') +
      ' | ' +
      query('solo-0.8') +
      ' | ' +
      query('crowd-1') +
      ' | ' +
      route[i].fps.toFixed(1) +
      ' | ' +
      route[i].p95.toFixed(1) +
      ' 毫秒 | ' +
      route[i].missing +
      ' |'
    )
  }),
]
const fullData = existsSync('.work/profile-1080.jsonl')
  ? lines('profile-1080.jsonl').filter(Boolean).map(JSON.parse)
  : []
const [fullDevice, ...fullMode] = fullData
const fullTable = []
if (fullMode.length === 10) {
  assert.deepEqual(fullDevice.viewport, { width: 1920, height: 1080 })
  assert.equal(fullDevice.backend, card.backend)
  fullTable.push(
    '### 全高清画面精度',
    '同一台机器另以 1920 × 1080 窗口复测。各档位预热后采样 ' +
      fullDevice.frames +
      ' 帧，表内为每秒绘制的帧数。中档使用 80% 线性分辨率，低档为 60% 并关闭反射。为保证结果可比，测试机位与 720p 固定位置测试一致。',
    [
      '| 层级 | 单人高 | 单人中 | 单人低 | 同屏压力高 | 同屏压力中 |',
      '| --- | ---: | ---: | ---: | ---: | ---: |',
      ...fullMode.map(({ level, samples }, i) => {
        assert.equal(level, layers[i].label)
        const cells = ['solo-1', 'solo-0.8', 'solo-0.6', 'crowd-1', 'crowd-0.8'].map(
          (id) => samples.find((s) => s.mode === id)?.fps.toFixed(1) || '—',
        )
        assert.ok(!cells.slice(0, 3).includes('—'))
        return '| ' + level + ' | ' + cells.join(' | ') + ' |'
      }),
    ].join('\n'),
  )
}
const sockets = []
for (const [path, desc] of [
  ['soak-2', '双人返场路线'],
  ['soak-3', '三人车库路线'],
  ['soak-4-final', '四人高温路线'],
  ['jitter', '四人附加延迟'],
  ['windows-live', '四人跨运行环境'],
]) {
  if (!existsSync('.work/' + path + '.log')) continue
  const complete = lines(path + '.log').find((q) => q.startsWith('complete '))
  if (final && !complete) throw Error('缺少长测结束记录 ' + path)
  if (!complete) continue
  const data = JSON.parse(complete.slice(9))
  assert.ok(data.rate > 11)
  sockets.push({ ...data, desc })
}
const partial = JSON.parse(
  lines('soak-4.log')
    .filter((q) => q.startsWith('net '))
    .at(-1)
    .slice(4),
)
const visits = (s) => [...new Set(s.checks.map((c) => 'Level ' + c.level))].join(' → ')
const network = [
  '| 组别 | 连续时长 | 各端逐字节相同的快照 | 平均同步率 | 最长间隔 | 经过的层级 |',
  '| --- | --- | ---: | ---: | ---: | --- |',
  ...sockets.map(
    (s) =>
      '| ' +
      s.desc +
      ' | ' +
      period(s.real) +
      ' | ' +
      s.matched +
      ' | ' +
      s.rate +
      ' Hz | ' +
      s.gap +
      ' 毫秒 | ' +
      visits(s) +
      ' |',
  ),
]
const allTests = existsSync('.work/tests-release.log') ? raw('tests-release.log') : ''
// 保留检验内容和计数，去掉测试机网卡地址与一次性的监听端口。
for (const [input, dest] of [
  ['tests-release.log', '自动测试.txt'],
  ['win-test-rc.log', 'Windows兼容层测试.txt'],
]) {
  if (existsSync('.work/' + input))
    writeFileSync(
      'docs/' + dest,
      raw(input).replace(/^# http:\/\/[\d.]+:\d+\s*$/gm, '# 本机网卡地址及临时端口已隐去') + '\n',
    )
}
const tested = allTests.match(/# pass (\d+)/)?.[1]
const remaining = allTests.match(/# fail (\d+)/)?.[1]
const fullCollection = allTests.match(/单人全收集用时 [^\n]*/)?.[0]
const reconnect = ['rotate', '1', '2', '3', '4'].flatMap((k) => {
  const filename = 'resume-' + k + '.log'
  if (!existsSync('.work/' + filename)) return []
  const line = lines(filename).find((l) => l.startsWith('complete '))
  if (!line) return []
  const r = JSON.parse(line.slice(9))
  assert.equal(r.count, 100)
  assert.equal(r.byLevel.at(-1).tapes, 1023)
  assert.equal(r.byLevel.length, 10)
  return [r]
})
if (final) {
  assert.equal(remaining, '0')
  assert.equal(newRoute.length, 10)
  assert.equal(reconnect.length, 5)
  assert.ok(raw('windows-rc2.log').includes('服务端测试通过'))
  assert.ok(raw('win-test-rc.log').includes('# pass ' + tested))
  assert.ok(raw('verify-rc.log').includes('# pass ' + tested))
  assert.ok(raw('lan-1717.log').includes('双人实测通过'))
  assert.ok(fullCollection)
  assert.equal(sockets.length, 5)
  assert.equal(fullMode.length, 10)
  assert.ok(raw('party-release.log').includes('空房回收通过'))
  assert.ok(raw('party-release.log').includes('共 30 条，地址顺序通过'))
  assert.equal(lines('review-release.log').filter((s) => s.includes('通过分区')).length, 80)
  assert.ok(raw('review-release.log').includes('双浏览器开房'))
}
const docs = [
  '# 失频 2.0 · 实测记录',
  '## 游玩时间与难度',
  '主路线共 12 次完整模拟，用时 ' +
    ranges(all) +
    '。各组均从 Level 0 进入，按游戏顺序通过其余九层并触发结算。每组使用 1717、1998、2006 三个随机种子。四次冲刺另用种子 1717。模拟器熟悉路线和答案，通过正式操作消息走路、转弯、动设备、闪光、避车和救援。碰撞、体力、追逐和倒地均启用。模拟时间取服务器的游戏时钟，模拟可加速执行。',
  '五小时是设计目标和自动模拟结果。真人可能走错路、读纸更慢，也可以背熟地图冲刺。下表列出普通路线与快跑的差异，尚无真人不间断五小时通关的计时结果。',
  timing.join('\n'),
  '普通路线的多人均值和人均倒地随人数增加。多人同样能相互救援，队伍配合仍会影响具体结果。每人独立追逐、逐点到场核验、全队共享闪光与更短时限用于限制分工带来的优势。',
  ...(fullCollection ? [fullCollection + '。'] : []),
  ...(reconnect.length === 5
    ? [
        '## 存档与换人',
        '单人、双人、三人、四人各跑一局，第五局按 1、3、2、4 人循环重建房间。每层在进线厅完成首次操作、每个分区接通第一站、出口开启时分别退出。通过相同的存档序列化和恢复代码重建房间，全程累计恢复 ' +
          total(reconnect, (q) => q.count) +
          ' 次，其中 ' +
          total(reconnect, (q) => q.timed) +
          ' 次处于限时操作中。逐次比较设备状态、录音、随机读数和剩余时间，五局都带着十卷录音走到了结局。重建后角色从安全位置重新出发。该项测试运行于游戏逻辑层，包含 ' +
          total(reconnect, (q) => q.changes) +
          ' 次队伍人数变动。浏览器实际刷新页面后的续玩由独立检查覆盖。',
      ]
    : []),
  '## 地图和每层时间',
  '统计共 ' +
    total(maps, (m) => m.walkable) +
    ' 个可通行的网格中心点，每格边长 2.6 米。格内仍可能有设备、低管、门片和动态车辆。每层一个进线厅和八个工作区，场景内共 ' +
    total(maps, (m) => m.orders) +
    ' 份交班单及副本，另有 80 张单独拍摄的现场照片。表中时间与步程取十二次普通路线均值。',
  floor.join('\n'),
  '## 图形表现',
  '测试机为 Linux、AMD Ryzen 5 5600G 核显、Chrome 158.0.8127.88、Node.js 22.22.1。WebGL 2 渲染器报告 ' +
    card.backend +
    '。窗口大小 1280 × 720。固定位置测试先预热材质，再采样每种模式的 ' +
    card.frames +
    ' 帧。压力组将三位队友和四个追逐者同时置于视野内。横线表示该场景未做这项压力采样。帧率单位为帧/秒。P95 表示 95% 的采样帧间隔不高于该值。其他显卡、分辨率和驱动的表现可能不同。',
  perf.join('\n'),
  '连续跨区列采用一次完整的移动渲染排查。让摄影机沿导航路径加速经过各区设备，预先打开闸门，不计入通关成绩。十关合计行进 ' +
    total(route, (r) => r.meters) +
    ' 米，绘制 ' +
    total(route, (r) => r.count) +
    ' 帧，检查经过的分块和附近八个采样点。未发现缺块，未发生 WebGL 上下文丢失。个别模型第一次出现时存在编译停顿，首轮最大单帧间隔为 ' +
    Math.max(...firstRoute.map((r) => r.max)) +
    ' 毫秒。' +
    (newRoute.length === 10
      ? '表格展示优化后按相同路径复测的结果。前九层依次测试，检查进程在末层中断，Level 6 按相同参数另行完整跑完。复测最大单帧间隔为 ' +
        Math.max(...newRoute.map((r) => r.max)) +
        ' 毫秒。'
      : ''),
  '根据排查结果调整了旅馆护墙板的深度绘制、监控渲染准备、实例颜色和交班单的缓存。原路线复测中' +
    fixed.map((q) => q.name + ' 为 ' + q.fps + ' 帧/秒').join('，') +
    '。' +
    (latest.length === 2
      ? '对首次触发慢帧的路段再单独复测，最长帧间隔分别为 ' +
        latest.map((q) => q.name + ' ' + q.max + ' 毫秒').join('、') +
        '。'
      : ''),
  ...fullTable,
  '## 多人联机',
  '浏览器测试包括创建房间、用邀请链接加入、手电、标记、地图、房主交接、中途补位和空房回收。[四浏览器试验](四人联机测试.txt)只预设章节解锁记录，入场后使用实际键鼠操作。另用[两个独立窗口](局域网测试.txt)分别从回环地址和本机网卡地址连接 1717 端口，检查带房号入场、位置标记和离房。独立的实时长测以各客户端收到的同一逻辑帧为单位逐字节比较 WebSocket 快照。长测由脚本控制，采用熟路冲刺模式，计时为实际流逝时间。',
  ...(sockets.length ? [network.join('\n')] : []),
  '附加延迟组在同机收发队列中模拟来宾双向约 100 毫秒延迟、抖动和每 45 秒一次的短暂停顿。它用于检验有序快照恢复。测试没有借用外部设备或实际蒲公英线路。',
  ...(sockets.some((s) => s.desc === '四人跨运行环境')
    ? [
        '跨运行环境组在 Wine 10.0 下运行 Windows 包内的服务器，用本机 Linux 上四个独立的 WebSocket 连接加入 Level 109。服务器和客户端在同一台电脑上经回环地址通信。',
      ]
    : []),
  '三人长测的外层命令返回了终止状态，独立测试进程持续运行至 4,680 秒，并在完成同步率、过关和连接状态检查后写下最终记录。表中数字取自该记录。',
  '早期另一轮四人长测最后一条采样为 ' +
    period(partial.real) +
    '，累计 ' +
    partial.matched +
    ' 组相同快照。该进程未留下正常结束记录，单独列出，不计入完成的长测。',
  '## 浏览器和程序检查',
  ...(tested
    ? [
        'Node 自动测试通过 ' +
          tested +
          ' 项，失败 ' +
          remaining +
          ' 项。测试记录中隐去了本机网卡地址和临时端口。详见[自动测试](自动测试.txt)。',
      ]
    : []),
  '另一次 Chrome 集成测试在游戏中使用终端和键盘，覆盖十个入口、八十个分区、返场活板门、结局、存档、续玩和双浏览器组队。为缩短检查时间，将角色移到设备附近并暂停追逐者。该检查只验证操作链路和画面，步行成绩见上表。详见[浏览器记录](浏览器测试.txt)。',
  '测试还核验了本地模型的嵌入材质、所有交班照片的独立性、配音和音效的解码、四种窗口尺寸下的选关页及十组中文正文与中英文论坛链接。多人联机证据来自同机独立客户端，未进行两台实体电脑的异地验收。',
  '## 离线包',
  '将 Linux 和 Windows 的候选发行包分别解压，核对运行时、游戏代码和素材。Linux 包在本机运行。Windows 包在 Ubuntu 的 Wine 10.0 环境中运行，两种启动文件均在带空格和中文的目录下验证。两端各使用包内的 Node.js 22.22.1 运行 39 项检查，校验重复启动和 WebSocket 组队开局。详见 [Windows 兼容层测试](Windows兼容层测试.txt)。未在 Windows 实体机上验证图形驱动或浏览器启动。',
  '本机实际服务的 285 个静态文件均与本地源文件逐字节比对。另从 36 段 Ogg 和两首 MP3 的中段分别请求一段数据，检查响应范围与原始音轨是否相同。全部通过。说明文档的本地链接及图片也已检查。',
  '## 复核方法',
  '在游戏源码目录安装依赖后，执行 README 中的测试命令。可执行 ' +
    String.fromCharCode(96) +
    'SIMULATE_RTT=100 node tests/soak.mjs 720 4 0' +
    String.fromCharCode(96) +
    ' 重现应用层延迟组。运行记录保留在 [数值明细](实测数据.json) 中。每条整局记录包含逐关时长、每位队员的移动距离、倒地与救援数。',
]
mkdirSync('docs', { recursive: true })
writeFileSync('docs/实测记录.md', docs.join('\n\n') + '\n')
writeFileSync(
  'docs/实测数据.json',
  JSON.stringify(
    {
      group,
      maps,
      card,
      render,
      fullDevice,
      fullMode,
      route,
      firstRoute,
      fixed,
      latest,
      sockets,
      partial,
      reconnect,
    },
    null,
    2,
  ) + '\n',
)
console.log('整局', all.length, '长测', sockets.length, '单元测试', tested, '完整移动检查', route.length)
