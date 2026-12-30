// Bloom: client wiring for the hudger/bloom primitives (calendar, viewer,
// planting list). No dependencies beyond hudger/ui.js. All hooks are
// data-bl-* attributes; every control is a native button or anchor.
import { copy } from './ui.js'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const STORE_KEY = 'bl-plant-list'
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function reduceMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function monthName(m) {
  return MONTHS[m - 1] || 'Month'
}

function tipFor(m) {
  if (m <= 3) return 'Order roots and seed now, scrub the pots, and plan the bed on paper.'
  if (m >= 11) return 'Tuck the beds in with mulch and order roots for spring planting.'
  return 'Order ahead and they will be waiting when the bed wakes up.'
}

function catalogFrom(root) {
  const items = new Map()
  for (const card of root.querySelectorAll('[data-bl-card], [data-bl-feature]')) {
    const id = card.getAttribute('data-id')
    if (!id || items.has(id)) continue
    items.set(id, {
      id,
      name: card.getAttribute('data-name') || 'Specimen',
      latin: card.getAttribute('data-latin') || '',
      price: Number(card.getAttribute('data-price')) || 0,
    })
  }
  return items
}

function loadList() {
  try {
    const raw = window.localStorage.getItem(STORE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

function storeList(ids) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(ids))
    return true
  } catch {
    return false
  }
}

export function initBloomCalendar(root) {
  const cal = root.querySelector('[data-bl-cal]')
  const grid = root.querySelector('[data-bl-index]')
  const empty = root.querySelector('[data-bl-empty]')
  const status = root.querySelector('[data-bl-status]')
  if (!cal || !grid) return { select() {} }
  const buttons = [...cal.querySelectorAll('[data-bl-month]')]
  const cards = [...grid.querySelectorAll('[data-bl-card]')]
  const emptyTitle = empty?.querySelector('[data-bl-empty-title]')
  const emptyText = empty?.querySelector('[data-bl-empty-text]')

  function select(month) {
    const active = month === 0 ? 0 : month
    for (const button of buttons) {
      const on = Number(button.getAttribute('data-bl-month')) === active
      button.setAttribute('aria-pressed', on ? 'true' : 'false')
      button.classList.toggle('is-on', on)
    }
    let shown = 0
    for (const card of cards) {
      const months = (card.getAttribute('data-months') || '').split(',')
      const hit = active === 0 || months.includes(String(active))
      card.hidden = !hit
      if (hit) shown += 1
    }
    const none = shown === 0 && active !== 0
    if (empty) empty.hidden = !none
    if (none && emptyTitle) emptyTitle.textContent = 'Nothing peaks in ' + monthName(active)
    if (none && emptyText) emptyText.textContent = tipFor(active)
    if (status) {
      status.textContent =
        active === 0
          ? 'Showing all ' + cards.length + ' specimens.'
          : shown === 0
            ? 'No specimens peak in ' + monthName(active) + '.'
            : shown + ' in bloom in ' + monthName(active) + '.'
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const month = Number(button.getAttribute('data-bl-month'))
      const pressed = button.getAttribute('aria-pressed') === 'true'
      select(pressed ? 0 : month)
    })
  }
  const initial = buttons.find((b) => b.getAttribute('aria-pressed') === 'true')
  select(initial ? Number(initial.getAttribute('data-bl-month')) : 0)
  return { select }
}

export function initBloomViewer(root) {
  const viewer = root.querySelector('[data-bl-viewer]')
  if (!viewer) return { show() {} }
  const features = [...viewer.querySelectorAll('[data-bl-feature]')]
  const thumbs = [...viewer.querySelectorAll("[data-bl-thumbs] [data-action='bl-view']")]
  const status = viewer.querySelector('[data-bl-view-status]')
  const stepLinks = [...viewer.querySelectorAll("[data-action='bl-step']")]
  if (!features.length) return { show() {} }
  const order = features.map((f) => f.getAttribute('data-id'))

  function show(id, focus) {
    if (!order.includes(id)) return
    for (const feature of features) feature.hidden = feature.getAttribute('data-id') !== id
    for (const thumb of thumbs) {
      const on = thumb.getAttribute('data-id') === id
      thumb.setAttribute('aria-pressed', on ? 'true' : 'false')
      thumb.classList.toggle('is-on', on)
    }
    const pos = order.indexOf(id)
    const prev = order[(pos + order.length - 1) % order.length]
    const next = order[(pos + 1) % order.length]
    for (const link of stepLinks) {
      const target = link.getAttribute('data-dir') === 'prev' ? prev : next
      link.setAttribute('href', '#bl-feat-' + target)
    }
    if (status) status.textContent = pos + 1 + ' of ' + order.length
    if (focus) {
      const name = viewer.querySelector('#bl-feat-' + CSS.escape(id) + ' [data-bl-feature-name]')
      name?.focus({ preventScroll: true })
    }
  }

  for (const thumb of thumbs) {
    thumb.addEventListener('click', () => {
      const id = thumb.dataset.id
      show(id, true)
      features
        .find((plate) => plate.dataset.id === id)
        ?.scrollIntoView({
          behavior: reduceMotion() ? 'auto' : 'smooth',
          block: 'start',
        })
    })
  }
  for (const link of stepLinks) {
    link.addEventListener('click', (event) => {
      const dir = link.getAttribute('data-dir')
      const current = features.find((f) => !f.hidden)?.getAttribute('data-id') || order[0]
      const pos = order.indexOf(current)
      const target =
        dir === 'prev' ? order[(pos + order.length - 1) % order.length] : order[(pos + 1) % order.length]
      event.preventDefault()
      show(target, false)
    })
  }
  const hash = (window.location.hash || '').replace('#bl-feat-', '')
  show(order.includes(hash) ? hash : order[0], false)
  return { show }
}

export function initPlantList(root, catalog) {
  const list = root.querySelector('[data-bl-list]')
  if (!list) return { ids: [] }
  const items = list.querySelector('[data-bl-items]')
  const empty = list.querySelector('[data-bl-list-empty]')
  const summary = list.querySelector('[data-bl-summary]')
  const count = list.querySelector('[data-bl-count]')
  const total = list.querySelector('[data-bl-total]')
  const status = list.querySelector('[data-bl-status]')
  const known = catalog || catalogFrom(root)
  let ids = loadList().filter((id) => known.has(id))
  let stored = true

  function persist() {
    stored = storeList(ids)
  }

  function paintSaveButtons() {
    for (const button of root.querySelectorAll("[data-action='bl-save']")) {
      const holder = button.closest('[data-id]')
      const id = holder?.getAttribute('data-id')
      if (!id || !known.has(id)) continue
      const on = ids.includes(id)
      button.setAttribute('aria-pressed', on ? 'true' : 'false')
      const label = on ? 'Saved' : 'Save to list'
      let painted = false
      button.childNodes.forEach((node) => {
        if (node.nodeType === 3 && /Save/.test(node.textContent || '')) {
          node.textContent = ' ' + label + ' '
          painted = true
        }
      })
      if (!painted) button.append(document.createTextNode(' ' + label))
    }
  }

  function clearAll() {
    ids = []
    persist()
    render('List cleared.')
  }

  function render(note) {
    items.replaceChildren()
    for (const id of ids) {
      const item = known.get(id)
      if (!item) continue
      const row = document.createElement('li')
      const main = document.createElement('div')
      main.className = 'bl-item-main'
      const name = document.createElement('strong')
      name.textContent = item.name
      const latin = document.createElement('small')
      latin.textContent = item.latin
      main.append(name, latin)
      const price = document.createElement('span')
      price.className = 'bl-item-price'
      price.textContent = money.format(item.price / 100)
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'h-btn h-ghost h-sm'
      remove.setAttribute('data-action', 'bl-remove')
      remove.setAttribute('data-id', id)
      remove.setAttribute('aria-label', 'Remove ' + item.name + ' from planting list')
      remove.textContent = 'Remove'
      row.append(main, price, remove)
      items.append(row)
    }
    const sum = ids.reduce((acc, id) => acc + (known.get(id)?.price || 0), 0)
    if (empty) empty.hidden = ids.length > 0
    if (summary) summary.hidden = ids.length === 0
    if (count) count.textContent = ids.length === 1 ? '1 plant' : ids.length + ' plants'
    if (total) total.textContent = money.format(sum / 100) + ' total'
    if (status && note) status.textContent = note
    paintSaveButtons()
  }

  function toggle(id) {
    if (!known.has(id)) return
    const item = known.get(id)
    if (ids.includes(id)) {
      ids = ids.filter((saved) => saved !== id)
      persist()
      render(item.name + ' removed from your list.')
    } else {
      ids = [...ids, id]
      persist()
      render(item.name + ' saved to your list.')
    }
    if (!stored && status) status.textContent += ' (List will not persist in this browser.)'
  }

  function lines() {
    return ids.map((id) => {
      const item = known.get(id)
      return item ? item.name + ' (' + item.latin + ') — ' + money.format(item.price / 100) : id
    })
  }

  async function copyList() {
    if (!ids.length) return
    await copy(['Planting list', ...lines()].join('\n'))
  }

  function downloadList() {
    if (!ids.length) return
    const sum = ids.reduce((acc, id) => acc + (known.get(id)?.price || 0), 0)
    const text = [
      'Planting list',
      ...lines(),
      'Total: ' + money.format(sum / 100),
      'Sample list — nothing was ordered.',
    ].join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    link.download = 'planting-list.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    if (status) status.textContent = 'List downloaded as a text file.'
  }

  let confirmTimer
  root.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-action]')
    if (!trigger || !root.contains(trigger)) return
    const action = trigger.getAttribute('data-action')
    const card = trigger.closest('[data-id]')
    const id = trigger.getAttribute('data-id') || card?.getAttribute('data-id')
    if ((action === 'bl-save' || action === 'bl-remove') && id) toggle(id)
    if (action === 'bl-copy') copyList()
    if (action === 'bl-download') downloadList()
    if (action === 'bl-clear') {
      clearTimeout(confirmTimer)
      if (!trigger.dataset.label) trigger.dataset.label = trigger.innerHTML
      if (trigger.dataset.armed === 'yes') {
        delete trigger.dataset.armed
        trigger.innerHTML = trigger.dataset.label
        clearAll()
      } else {
        trigger.dataset.armed = 'yes'
        trigger.textContent = 'Click again to confirm'
        confirmTimer = setTimeout(() => {
          if (trigger.dataset.armed === 'yes') {
            delete trigger.dataset.armed
            trigger.innerHTML = trigger.dataset.label
          }
        }, 4000)
      }
    }
  })
  render('')
  return {
    get ids() {
      return [...ids]
    },
    toggle,
    copyList,
    downloadList,
    render,
    clearAll,
  }
}

export function initBloom(scope = document) {
  const calendar = initBloomCalendar(scope)
  const viewer = initBloomViewer(scope)
  const planting = initPlantList(scope)
  scope.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-action]')
    if (trigger?.dataset.action === 'bl-show-all') calendar.select(0)
    if (trigger?.dataset.action === 'bl-inspect') {
      viewer.show(trigger.closest('[data-id]')?.dataset.id, true)
      scope
        .querySelector('[data-bl-viewer]')
        ?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' })
    }
  })
  return { calendar, viewer, planting }
}
