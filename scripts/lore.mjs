// 从中文索引与各正文页的讨论入口交叉核验。只输出书目和游戏自己的改编说明。
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { setTimeout as pause } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { layers } from '../public/layers.js'

const dir = '.work/lore'
mkdirSync(dir, { recursive: true })
const catalog = 'https://backrooms-wiki-cn.wikidot.com/normal-levels-i'
const check = process.argv.includes('--refresh')
async function page(path, url) {
  const file = dir + '/' + path + '.html'
  if (check || !existsSync(file)) {
    const body = execFileSync('curl', ['--fail', '-LsS', '--max-time', '33', '--retry', '2', url], {
      encoding: 'utf8',
      maxBuffer: 8e6,
    })
    assert(body.includes(url.includes('backrooms-wiki-cn.') ? 'The Backrooms中文维基' : 'The Backrooms'), url)
    writeFileSync(file, body)
    await pause(450)
  }
  return readFileSync(file, 'utf8')
}
const rows = [],
  external = [],
  restricted = []
const table = await page('index', catalog)
for (const layer of layers) {
  const { number: n, title, author, translator, source, forum, publicForum, label } = layer
  const quote = 'Level ' + n + ' - “' + title + '”'
  const listed = table.includes('href="/level-' + n + '">Level ' + n + '</a> - “' + title + '”')
  assert.ok(listed, '未在层级表找到 ' + quote)
  const body = await page(n, source)
  assert.ok(body.includes('<title>' + quote + ' - The Backrooms中文维基</title>'), quote)
  const button = body.match(/href="([^"]+)"[^>]*id="discuss-button"[^>]*>讨论\s*\((\d+)\)<\/a>/)
  assert.ok(button, source)
  assert.equal(new URL(button[1], source).href, forum)
  const thread = await page('forum' + n, forum)
  assert.ok(thread.includes('论坛讨论串 - The Backrooms中文维基'), forum)
  if (thread.includes('私有内容')) restricted.push(n)
  else assert.ok(thread.includes('class="post-container"'), forum)
  const english = 'https://backrooms-wiki.wikidot.com/level-' + n
  const article = await page('en-' + n, english)
  const link = article.match(/href="([^"]+)"[^>]*id="discuss-button"[^>]*>Discuss\s*\((\d+)\)<\/a>/)
  assert.ok(link, english)
  assert.equal(new URL(link[1], english).href, publicForum)
  const openThread = await page('topic-' + n, publicForum)
  const name = article.match(/<title>(Level \d+ - .*?) - The Backrooms<\/title>/)?.[1]
  assert.ok(name?.startsWith('Level ' + n + ' - '), english)
  assert.ok(openThread.includes('href="/level-' + n + '">' + name + '</a> / Discussion'), publicForum)
  const postCount = Number(openThread.match(/Number of posts:\s*(\d+)/)?.[1])
  assert.ok(
    postCount > 0 &&
      openThread.includes('class="post-container"') &&
      openThread.includes('class="post" id="post-'),
    publicForum,
  )
  external.push(
    '| [' +
      name.replaceAll('&quot;', '"') +
      '](' +
      english +
      ') | [公开讨论](' +
      publicForum +
      ') | ' +
      postCount +
      ' |',
  )
  assert.ok(body.includes('creativecommons.org/licenses/by-sa/3.0'))
  const count = Number(button[2])
  rows.push(
    '| [' +
      label +
      '](' +
      source +
      ') | [讨论串](' +
      forum +
      ') | ' +
      count +
      ' | ' +
      author +
      ' | ' +
      translator +
      ' |',
  )
  console.log(label, '中文站讨论数', count, '英文站公开帖数', postCount)
}
const parts = [
  '# 《失频》层级考据与署名',
  '关卡顺序按本作的失踪录音故事编排。十个名字均取自[后室中文维基的普通层级表](' +
    catalog +
    ')。每层设有进线厅和三个调查地点，地点名称、电话局和谜题是本作创作。六种新增追兵见[行动记录](行动记录.md)。四种追逐实体的出处、署名与游戏改动见[追逐更新](追逐更新.md)。关卡间的电梯和接线顺序也属于游戏剧情。',
  '## 层级与社区讨论',
  '中文名称与编号逐项对照层级表和十篇正文。中文讨论链接、数量来自每篇正文的讨论按钮。复查时有 ' +
    restricted.length +
    ' 个中文讨论区向访客显示“私有内容”，需要相应站点权限。此处不引用受限帖文。下方另列十个可以公开阅读的英文论坛讨论串。',
  [
    '| 实际关卡与正文 | 后室论坛 | 讨论数 | 作者或重写者 | 中文译者 |',
    '| --- | --- | ---: | --- | --- |',
    ...rows,
  ].join('\n'),
  '## 对应的公开论坛',
  '逐层检查英文正文页的讨论按钮、论坛标题、回链和公开帖文。表中数量取核对时论坛所列总帖数。中英文站会分别修订条目。例如英文 Level 0 目前题为 “Threshold”，游戏采用中文站的“教学关卡”。',
  ['| 英文正文 | 对应讨论串 | 公开帖数 |', '| --- | --- | ---: |', ...external].join('\n'),
  '另外查阅了百度[backrooms 后室吧的切入与切出讨论](https://tieba.baidu.com/p/7993253401)，用于设计 Level 0 的墙纸接缝。其余九层的设定采用上表所列的维基正文，未逐层核到百度贴吧原帖。不同站点、旧版本和二次创作中的层级名称可能有差异。',
  '## 如何在游戏中辨认',
  ...layers.map((l) => '### ' + l.label + '\n\n' + l.report + '\n\n' + l.rule),
  '## 授权与改编',
  '上列层级设定来自 The Backrooms 中文维基。作者、重写者与译者按对应中文页面署名，更多创作和修订记录见各正文的署名与历史。游戏用自己的文字缩写、翻译或重述设定，调整空间比例、入口出口、危险节奏与合作规则。层级设定的改编文字与场景设计按[知识共享署名－相同方式共享 3.0 未本地化版本](https://creativecommons.org/licenses/by-sa/3.0/)提供。未引入原条目配图、商业游戏地图文件或角色资产。独立代码、录音、音乐、模型与贴图的来源另见 [CREDITS](../CREDITS.md)。',
  '在源代码目录执行 `node scripts/lore.mjs --refresh` 可再次对照公开页面。离线时可查阅本文的改编说明和已核验的书目。',
]
writeFileSync('docs/层级考据.md', parts.join('\n\n') + '\n')
