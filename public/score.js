// 外部完整曲目。文件来源与原始校验值见 audio/sources.txt 与 audio/bonus-sources.txt。
export const score = [
  [0, 'Hazy Darkness'],
  [3, 'Factory Ambiance'],
  [37, 'Ancient Caverns'],
  [35, 'Dark Factory'],
  [109, 'A Lurking Evil'],
  [115, 'Echoes of the Past'],
  [2, 'Dark Cavern Ambient'],
  [5, 'Creepy Ambient Loop'],
  [74, 'Horror Loop'],
  [6, 'Abandoned Passages'],
  [1, 'Post Apocalyptic Wastelands'],
  [4, 'Overture'],
  [9, 'Last House on the Left'],
  [54, 'Lost in a Bad Place'],
  [69, 'The Dread', 10],
  [10, 'Long Note Three', 12],
  [94, 'Olde Timey'],
  [11, 'Lost Time'],
  [36, 'Echoes of Time'],
  [46, 'Gathering Darkness'],
  [93, 'Ice Demon'],
  [63, 'Floating Cities'],
  [188, 'Long Note Four'],
  [48, 'Atlantean Twilight', 104],
  [97, 'Unlight', 53],
  [7, 'Deep Noise'],
  [8, 'Lightless Dawn', 8],
  [23, 'Deep Haze'],
  [27, 'Meditation Impromptu 01'],
  [34, 'Anxiety'],
]
export const trackName = (idx) =>
  idx === -2 ? 'the-hive' : idx < 0 ? 'long-note-two' : 'level-' + score[idx][0]
// 第三列只供设置页跳过安静的引子。游戏一律从完整录音开头播放。
export const previewStart = (idx) => score[idx]?.[2] ?? 0
