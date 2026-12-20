// 打包用的全尺寸截图。浏览器实玩画面和编排的样片帧分开标明。
import { readdirSync, copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { layers } from '../public/layers.js'
const read = process.argv[2] || '.work/final-browser',
  dest = 'docs/screens'
mkdirSync(dest, { recursive: true })
for (const file of readdirSync(read))
  if (file.endsWith('.jpg') && file !== 'error.jpg') copyFileSync(read + '/' + file, dest + '/' + file)
for (const name of ['four', 'four-map', 'forum', 'chapters-1280'])
  copyFileSync('.work/group/' + name + '.jpg', dest + '/' + name + '.jpg')
const reel = [
  [0, 207, '交班单和先前值班员留下的现场照片。'],
  [1, 342, '监控屏显示同一处走廊里的摄影者。'],
  [1, 459, '接线员耳边有铜罩，口部的三条线连着胸前的接线板。'],
  [2, 550, '拱下的池水和瓷砖上方的天光。'],
  [3, 715, '灯光恢复后，车辆占据先前空着的停车位。'],
  [4, 867, '白面人的罩衣和接近镜头的瓷面。'],
  [5, 948, '跟着背负收录机的队友穿过档案通道。'],
  [6, 1100, '管廊内的追逐者打开下颌。'],
  [7, 1163, '旅馆的墙纸里出现一双眼睛。'],
  [7, 1248, '巡夜人转向手电，额前探照灯照亮走廊。'],
  [8, 1328, '演出中，观众坐在台下。'],
  [8, 1383, '白色面具在红幕前表演。'],
  [8, 1463, '掌声停止后，原来的礼堂空无一人。'],
  [9, 1609, '回声仪推算出的近处轮廓。'],
]
const add = (name, label) => '![' + label + '](screens/' + name + '.jpg)'
const docs = [
  '# 失频 · 实机预览',
  '## 正常游玩界面',
  '以下为 Chrome 中游戏页面的直接截图。室内第一人称画面是 WebGL 实时渲染，菜单使用独立封面。图纸需要玩家按住 Tab 主动展开。',
  add('menu', '主菜单'),
  add('chapters-1280', '十个实际层级'),
  add('forum', '游戏内层级原文和论坛链接'),
  add('leader', '进入关卡'),
  add('level1', 'Level 0 的营业厅'),
  add('sector', '本区纸质平面图'),
  add('overview', '整层图'),
  add('matrix', '六路接线矩阵'),
  add('coop', '两名浏览器玩家进入同一局'),
  '四名队员通过独立浏览器加入 Level 109。队员在走廊里分别行走、下蹲和开灯，按 Tab 可以看到全队的方位与距离。',
  add('four', '四人同场'),
  add('four-map', '多人纸质图纸'),
  '## 录制用机位',
  '下列图片取自游戏引擎逐帧录制的 70 秒预览。为了近距离检查服装、阴影、眼神和关节，安排了角色站位、摄像机路线和事件时机。角落的层级名称是预览片标注。正常游玩使用上一节的取景器。完整视频结尾含突脸。',
]
for (const [idx, frame, caption] of reel) {
  const name = 'take-' + frame
  copyFileSync('.work/reel2/' + String(frame).padStart(5, '0') + '.jpg', dest + '/' + name + '.jpg')
  const label = layers[idx].label
  docs.push('**' + label + '**　' + caption, add(name, label + ' ' + caption))
}
docs.push('## 十层入场时的原始画面', '每层从其进线厅开始，初始视角、灯光和画质由浏览器内实际运行的客户端决定。')
for (const [idx, layer] of layers.entries()) docs.push('### ' + layer.label, add('level' + (idx + 1), layer.label))
docs.push('[层级出处与改编](层级考据.md) · [实测记录](实测记录.md) · [安装与操作](../README.md)')
writeFileSync('docs/实机预览.md', docs.join('\n\n') + '\n')
