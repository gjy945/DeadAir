import { label as bindLabel } from './bindings.js'
import { products } from './supplies.js'

export function kitMarkup(bag, slot, selected) {
  const cell = (n) => {
    const kind = bag[n]
    const label = kind ? products[kind].join('，') : '空位'
    return (
      '<button class="square" data-a="' +
      n +
      '" data-item="' +
      (kind || '') +
      '" aria-label="' +
      label +
      '" aria-pressed="' +
      (selected === n) +
      '" draggable="' +
      !!kind +
      '"><i></i></button>'
    )
  }
  const pockets = [0, 1, 2]
    .filter((n) => n !== slot)
    .map(cell)
    .join('')
  return (
    '<h2 class="strip kitTitle">库存</h2><section class="kit" aria-label="随身物品">' +
    '<div class="pockets"><h3 class="strip">快捷栏</h3><h4 class="strip">主手</h4>' +
    cell(slot) +
    '<h4 class="strip">口袋</h4>' +
    pockets +
    '</div>' +
    '<div class="satchel"><h3 class="strip">背包</h3><div>' +
    bag
      .slice(3)
      .map((_, i) => cell(3 + i))
      .join('') +
    '</div></div>' +
    '<aside class="inspection" aria-live="polite"><div class="condition"><i data-item="brain"></i><label>体力 <progress id="reserve" max="1"></progress></label></div><div class="detail" hidden><i></i><strong></strong><p></p></div></aside>' +
    '</section><div class="strip kitTools">拖动换位　右键装备　<button data-a="back">' +
    bindLabel('KeyB') +
    '　收起</button></div>'
  )
}

export function bindKit(root, bag, slot, selected, swap) {
  const detail = root.querySelector('.detail'),
    status = root.querySelector('.condition')
  function inspect(n) {
    const kind = bag[n]
    detail.hidden = !kind
    status.hidden = !!kind
    if (!kind) return
    detail.querySelector('i').dataset.item = kind
    detail.querySelector('strong').textContent = products[kind][0]
    detail.querySelector('p').textContent = products[kind][1]
  }
  let drag = -1
  for (const el of root.querySelectorAll('.square')) {
    const n = Number(el.dataset.a)
    el.onpointerenter = el.onfocus = () => inspect(n)
    el.onpointerleave = el.onblur = () => inspect(selected)
    el.oncontextmenu = (e) => {
      e.preventDefault()
      if (bag[n] && n !== slot) swap(n, slot)
    }
    el.ondragstart = (e) => {
      if (!bag[n]) return e.preventDefault()
      drag = n
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', String(n))
    }
    el.ondragover = (e) => {
      if (drag < 0) return
      e.preventDefault()
      el.classList.add('drop')
    }
    el.ondragleave = () => el.classList.remove('drop')
    el.ondragend = () => {
      drag = -1
    }
    el.ondrop = (e) => {
      e.preventDefault()
      el.classList.remove('drop')
      if (drag >= 0 && drag !== n) swap(drag, n)
      drag = -1
    }
  }
  inspect(selected)
}
