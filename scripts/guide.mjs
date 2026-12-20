// 只列线索来源和地名，不读取题目种子或解答。
import { writeFileSync } from 'node:fs'
import { layout } from '../public/levels.js'
const lines = [
  '# 失频 2.8 · 无剧透值班手册',
  '按 F 拾取，B 整理，1 / 2 / 3 切换，右键使用。按住 R 看纸条。按住 Tab 查看已找到的读数和当前调查地点，按 M 切换全图。按 H 重听磁带或报时。仪器上也可以按 H 查看提示。Level 0 按 J 回拨分机。查线台用 A 到 E 监听，1 到 5 插线，退格拔线，空格转接。底片用左右键翻帧，数字键选机位，空格冲印。Level 37 配重箱用 1 – 5 挂取铁块，R 清空，空格落闸。Level 109 的看片箱用鼠标或方向键移动放大镜，空格确认。Level 5 按 F 叫门，听完再回敲。按 Esc 或 P 后可返回主菜单或退出游戏。',
  '每一层都有一盘遗失的录音。录音影响结局。纸上的红笔圈出了值得留意的物件，偶尔也只是某人的涂改。',
  '| 层级 | 从哪件事开始 | 后续地点 |\n| --- | --- | --- |',
]
for (let i = 0; i < 10; i++) {
  const map = layout(i)
  lines[3] +=
    '\n| ' + map.l.title + ' | ' + map.l.mission + ' | ' + map.zones.map((z) => z.task.name).join('、') + ' |'
}
writeFileSync('docs/攻略.md', lines.join('\n\n') + '\n')
