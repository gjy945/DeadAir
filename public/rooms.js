import { blueprints } from './room-layouts.js'

// 实际使用过的房间。每行依次是门牌、两件主要陈设、保留下来的生活痕迹。
const rooms = [
  '收发室 parcel files 印章未干|话务休息室 sofa radio 交班差一人|监听室 recorder cupboard 右声道杂音|工会阅览室 library chairs 报纸停在周四|相纸库 files trolley 暗袋未封|失物招领 luggage store 本月无人认领|长途值班室 desk clock 末班无人接听|留样间 cupboard parcel 切勿拆封',
  '电工值宿室 radio chairs 水已烧开|工具借还处 service store 少一把扳手|母线监控室 desk instruments 三线停电|备用机房 dynamo compressor 下次试车 周一|检修班 trolley service 下班请拉闸|旧线缆库 store parcel 限载半吨|继电器室 instruments desk 接地待查|事故录音间 recorder files 切勿消磁',
  '救生员室 chairs clinic 岸上无回音|泳具寄放处 store luggage 丢失钥匙三枚|水质化验室 exam cupboard 取样时刻 03时|毛巾房 trolley store 白巾只出不进|泵站控制室 compressor service 停泵后仍有水声|旧更衣间 luggage chairs 湿衣未干|广播值班室 recorder desk 闭馆铃失灵|理疗室 wheel medic 暂停接待',
  '收费岗亭 desk recorder 今日零车|拖车调度室 service radio 只出不进|车籍档案室 files library 蓝色车辆待核|车主等候区 sofa luggage 车主仍未返回|坡道控制间 dynamo desk 道闸误升|轮胎修理间 compressor trolley 轮压不足|监控分机房 projection instruments 盲区四处|保洁仓 store service 地面刚拖过',
  '预检分诊台 clinic wheel 夜间停诊|家属等候室 chairs sofa 末班探视结束|消毒准备室 medic instruments 留样勿动|废弃化验室 exam trolley 冷藏中断|心电图室 instruments wheel 三床未归|病服库 cupboard store 清点还差两套|病案室 files recorder 病历未签字|门诊药房 trolley clinic 过期药隔离',
  '过期卷宗室 files store 暂缓销毁|阅览等候室 library chairs 闭馆前归还|底片修复间 projection exam 显影灯常亮|借阅室 desk cupboard 无人还书|编目室 library files 重号待查|口述资料室 recorder sofa 本卷缺尾|防潮间 compressor trolley 门窗常闭|封存库 parcel cupboard 封条脱落',
  '检修工段 service desk 未办理交接|隔声休息间 sofa recorder 入内请轻声|泄压站 compressor instruments 放空阀已关|机油库 store trolley 禁止烟火|工具校验室 instruments service 零点漂移|风机房 dynamo compressor 风道不通|应急电源室 desk dynamo 断电后自启|废件库 trolley parcel 回收延期',
  '行李寄存处 luggage trolley 客人未退房|夜班茶室 sofa clock 茶还温着|婚宴账房 desk files 礼簿少一页|布草间 store cupboard 新床单未到|回廊琴房 recorder chairs 每晚八点|旧书房 library clock 请留一盏灯|总经理室 cupboard sofa 只接内线|空置套房 luggage desk 清扫免扰',
  '验票处 desk chairs 本场满座|道具寄存处 store luggage 请归还面具|剪接室 projection files 胶片勿折|化妆间 chairs cupboard 演员未到|乐队休息室 recorder sofa 本场无伴奏|服装间 luggage trolley 缺一件外套|舞台配电室 dynamo service 谢幕后断电|放映资料室 library projection 末卷倒放',
  '总机值班室 recorder desk 停机勿拨|听音间 chairs clock 闭眼复听|中继接线室 instruments files 线路占用|夜班宿舍 sofa luggage 床位已满|蓄电池室 dynamo service 备用电源故障|废机仓 store compressor 回收暂停|末班查号台 desk library 未登记号码|录音保管室 files recorder 留声至天明',
]
const tables = blueprints.map((plans, idx) => {
  const furniture = new Map()
  const records = rooms[idx].split('|')
  const entries = plans.map(([i, j, dx, dz, lo, hi, depth, ...layout], index) => {
    const [name, main, other, ...memo] = records[index].split(' ')
    const pos = (u, v) => [i + dz * u + dx * v, j - dx * u + dz * v]
    const pieces = []
    for (let k = 0; k < layout.length; k += 2) {
      const [x, y] = pos(layout[k], layout[k + 1])
      const type = k ? other : main
      furniture.set(y * 1024 + x, type === 'radio' ? 'recorder' : type)
      pieces.push({ i: x, j: y, type })
    }
    return {
      index,
      i,
      j,
      dx,
      dz,
      lo,
      hi,
      depth,
      pos,
      pieces,
      name,
      memo: memo.join(' '),
      sector: Math.floor(index / 2) - 1,
    }
  })
  return { entries, furniture }
})
export const roomFurniture = (idx, i, j) => tables[idx].furniture.get(j * 1024 + i)
export function buildRooms(idx, floor) {
  const rooms = tables[idx].entries
  const cells = new Map()
  for (const room of rooms) {
    const { lo, hi, depth, pos, pieces } = room
    for (let u = lo - 1; u <= hi + 1; u++)
      for (let v = 0; v <= depth + 1; v++) {
        const [x, y] = pos(u, v)
        const border = u < lo || u > hi || v === 0 || v > depth
        const next = border && (u !== 0 || v !== 0) ? '#' : floor[y][x] === 'J' ? 'J' : '.'
        floor[y][x] = next
        if (next !== '#') cells.set(y * 1024 + x, room)
      }
    for (const q of pieces) floor[q.j][q.i] = 'T'
  }
  return { rooms, roomAt: (i, j) => cells.get(j * 1024 + i) }
}
