// Calendar arithmetic is UTC on civil dates. Only "Today" uses the device zone.
// Never pass a date-only value through the device's timezone or a DST transition.
const pad = n => String(n).padStart(2, '0')
const iso = date => date.toISOString().slice(0, 10)
const civil = value => new Date(`${value}T00:00:00Z`)
const parts = value => new Set((value || '').split(/\s+/).filter(Boolean))
const fmt = options => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options })
const longDay = fmt({ dateStyle: 'full' })
const shortDay = fmt({ month: 'short', weekday: 'short', day: 'numeric' })
const monthYear = fmt({ month: 'long', year: 'numeric' })
const monthName = fmt({ month: 'short' })
const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
const first = value => value.slice(0, 7) + '-01'
const clamp = (value, lo, hi) => value < lo ? lo : value > hi ? hi : value
const validDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000') &&
  Number.isFinite(civil(value).getTime()) && iso(civil(value)) === value

export function moveDate(value, days, months = 0) {
  const d = civil(value)
  if (months) {
    const day = d.getUTCDate()
    d.setUTCMonth(d.getUTCMonth() + months + 1, 0)
    d.setUTCDate(Math.min(day, d.getUTCDate()))
  }
  d.setUTCDate(d.getUTCDate() + days)
  if (d.getUTCFullYear() < 1 || d.getUTCFullYear() > 9999) return ''
  return iso(d)
}

export function monthCells(value) {
  const start = first(value)
  const offset = (civil(start).getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => moveDate(start, i - offset))
}

function preset(value, span) {
  if (span !== 'month') return [value, moveDate(value, Number(span) - 1)]
  const start = first(value)
  const next = moveDate(start, 0, 1)
  return [start, next ? moveDate(next, -1) : '9999-12-31']
}

function minutes(value) {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}

export function timeOptions(min, max, step, day, blocked, military) {
  const rows = []
  const end = minutes(max)
  if (!Number.isInteger(step) || step < 1) return rows
  for (let i = minutes(min); i <= end && i < 1440; i += step) {
    const hour = Math.floor(i / 60)
    const mm = pad(i % 60)
    const value = `${pad(hour)}:${mm}`
    rows.push({
      value,
      title: military ? value : `${hour % 12 || 12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`,
      busy: blocked.has(value) || blocked.has(`${day}T${value}`),
      group: hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening',
    })
  }
  return rows
}

function button(text, value, selected, disabled = false) {
  const el = document.createElement('button')
  el.type = 'button'
  el.textContent = text
  el.value = value
  el.tabIndex = -1
  el.setAttribute('aria-pressed', String(selected))
  if (disabled) el.setAttribute('aria-disabled', 'true')
  return el
}

function setup(box) {
  const find = selector => box.querySelector(selector)
  const [date, end] = box.querySelectorAll('input[type=date]')
  const time = find('input[type=time]')
  const panel = find('.h-pick-panel')
  const trigger = find('.h-pick-open')
  const grid = find('.h-pick-grid')
  const slots = find('.h-pick-slots')
  const heading = find('[data-period-title]')
  const status = find('.h-pick-status')
  const blocked = parts(date?.dataset.blocked)
  const marked = parts(date?.dataset.marked)
  const busy = parts(time?.dataset.blocked)
  const min = validDay(date?.min) ? date.min : '0001-01-01'
  const max = validDay(date?.max) ? date.max : '9999-12-31'
  const available = value => validDay(value) && value >= min && value <= max && !blocked.has(value)
  let cursor
  let months = false
  let military = false
  let sending = false

  function monthGrid(focus = false) {
    const base = first(cursor)
    const year = base.slice(0, 4)
    const now = today()
    const keys = months
      ? Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}-01`)
      : monthCells(cursor)
    heading.firstElementChild.textContent = months ? year : monthYear.format(civil(cursor))
    heading.setAttribute('aria-expanded', String(months))
    find('.h-pick-week').hidden = months
    grid.classList.toggle('is-months', months)
    grid.setAttribute('aria-label', heading.textContent)
    for (const arrow of panel.querySelectorAll('[data-turn]')) {
      const direction = Number(arrow.dataset.turn)
      const next = moveDate(cursor, 0, direction * (months ? 12 : 1))
      const n = months ? 4 : 7
      arrow.disabled = !next || next.slice(0, n) < min.slice(0, n) || next.slice(0, n) > max.slice(0, n)
      arrow.ariaLabel = `${direction < 0 ? 'Previous' : 'Next'} ${months ? 'year' : 'month'}`
    }
    find('[data-today]').disabled = !available(now)
    find('.h-pick-key').hidden = !marked.size
    for (const item of panel.querySelectorAll('[data-span]')) {
      const [a, b] = preset(now, item.dataset.span)
      item.disabled = !available(a) || !available(b)
      item.setAttribute('aria-pressed', String(date.value === a && end.value === b))
    }
    const nodes = keys.map(key => {
      if (!key) return document.createElement('span')
      if (months) {
        const el = button(monthName.format(civil(key)), key, key === first(date.value), key < first(min) || key > first(max))
        if (key === base) el.tabIndex = 0
        return el
      }
      const selected = key === date.value || key === end?.value
      const el = button(String(Number(key.slice(-2))), key, selected, !available(key))
      el.ariaLabel = longDay.format(civil(key)) + (marked.has(key) ? ', scheduled' : '')
      if (key === cursor) el.tabIndex = 0
      if (key === now) el.setAttribute('aria-current', 'date')
      if (first(key) !== base) el.classList.add('outside')
      if (marked.has(key)) el.classList.add('marked')
      return el
    })
    grid.replaceChildren(...nodes)
    paintRange()
    if (focus) grid.querySelector('[tabindex="0"]')?.focus()
  }

  function paintRange(hover = '') {
    if (!end || months) return
    const a = date.value
    const b = end.value || hover
    for (const cell of grid.querySelectorAll('button')) {
      const inside = !!a && !!b && a !== b && cell.value >= (a < b ? a : b) && cell.value <= (a < b ? b : a)
      cell.classList.toggle('between', inside)
      cell.classList.toggle('range-start', inside && cell.value === (a < b ? a : b))
      cell.classList.toggle('range-end', inside && cell.value === (a < b ? b : a))
    }
  }

  function drawSlots() {
    const active = slots.contains(document.activeElement) ? document.activeElement.value : ''
    const day = date?.value || ''
    const options = timeOptions(time.min || '00:00', time.max || '23:59', Number(time.step) / 60, day, busy, military)
    const waiting = date && !available(day)
    const nodes = []
    let last = ''
    let tab
    let firstOpen
    find('.h-pick-clock strong').textContent = validDay(day) ? shortDay.format(civil(day)) : 'Start time'
    const count = waiting ? 0 : options.filter(option => !option.busy).length
    find('[data-openings]').textContent = count ? `${count} ${count === 1 ? 'opening' : 'openings'}` : ''
    find('[data-clear-time]').disabled = !time.value
    for (const { value, title, group, busy } of options) {
      if (waiting) break
      if (group !== last) {
        const label = document.createElement('span')
        label.textContent = group
        nodes.push(label)
        last = group
      }
      const el = button(title, value, time.value === value, busy)
      if (!busy && !firstOpen) firstOpen = el
      if (!busy && value === (active || time.value)) tab = el
      nodes.push(el)
    }
    if (!firstOpen) {
      const empty = document.createElement('p')
      empty.textContent = waiting ? 'Choose a date first.' : 'No times available.'
      slots.replaceChildren(empty)
      return
    }
    tab ??= firstOpen
    tab.tabIndex = 0
    slots.replaceChildren(...nodes)
    if (active) tab.focus({ preventScroll: true })
  }

  function sync() {
    let message = ''
    if (date) {
      const invalid = date.value && !available(date.value)
      date.setCustomValidity(invalid ? 'Choose an available date.' : '')
      if (invalid) message = date.validationMessage
    }
    if (end) {
      const [a, b] = [date.value, end.value]
      const issue = b && !available(b) ? 'Choose an available end date.'
        : a && !b ? 'Choose an end date.' : !a && b ? 'Choose a start date.'
        : a && b && b < a ? 'End must be on or after start.' : ''
      end.setCustomValidity(issue)
      message ||= issue || (a && b ? a === b ? '1 day selected' : `${1 + (civil(b) - civil(a)) / 86400000} days selected` : '')
    }
    if (time) {
      const taken = busy.has(time.value) || busy.has(`${date?.value}T${time.value}`)
      const issue = taken ? 'That time is unavailable.' : time.value && date && !date.value ? 'Choose a date for this time.' : ''
      time.setCustomValidity(issue)
      if (issue) message ||= issue
    }
    status.textContent = message
    status.classList.toggle('is-error', !!message && !!find('input:invalid') && !(end && !end.value))
    if (grid) monthGrid()
    if (slots) drawSlots()
  }

  function reset() {
    months = false
    cursor = clamp(validDay(date?.value) ? date.value : today(), min, max)
    sync()
  }

  // Set both values before notifying a form, so listeners never see a stale pair.
  function set(values) {
    const changed = []
    for (const [input, value] of values) {
      if (input.value === value) continue
      input.value = value
      changed.push(input)
    }
    sync()
    sending = true
    try {
      for (const input of changed) {
        for (const type of ['input', 'change']) input.dispatchEvent(new Event(type, { bubbles: true }))
      }
    } finally { sending = false }
  }

  function pickDay(key) {
    months = false
    if (key) cursor = key
    if (end) {
      if (!key || !date.value || end.value) set([[date, key], [end, '']])
      else {
        const [a, b] = [date.value, key].sort()
        set([[date, a], [end, b]])
      }
    } else {
      const changes = [[date, key]]
      if (time && (!key || busy.has(`${key}T${time.value}`))) changes.push([time, ''])
      set(changes)
    }
    if (trigger) closePicker()
    else grid.querySelector('[tabindex="0"]')?.focus({ preventScroll: true })
  }

  function closePicker() {
    if (!panel.matches(':popover-open')) return
    panel.hidePopover()
    trigger.focus({ preventScroll: true })
  }

  function onClick(event) {
    const el = event.target.closest('button')
    if (!el || el.getAttribute('aria-disabled') === 'true') return
    const data = el.dataset
    if (el === heading) {
      months = !months
      monthGrid(true)
    } else if (data.turn) {
      cursor = clamp(moveDate(cursor, 0, Number(data.turn) * (months ? 12 : 1)), min, max)
      monthGrid()
    } else if (grid?.contains(el)) {
      if (!months) return pickDay(el.value)
      cursor = clamp(el.value, min, max)
      months = false
      monthGrid(true)
    } else if ('today' in data) pickDay(today())
    else if ('clear' in data) pickDay('')
    else if (data.span) {
      const [a, b] = preset(today(), data.span)
      cursor = a
      months = false
      set([[date, a], [end, b]])
    } else if (data.format) {
      military = data.format === '24'
      for (const option of panel.querySelectorAll('[data-format]')) option.setAttribute('aria-pressed', String(option === el))
      drawSlots()
    } else if (slots?.contains(el) || 'clearTime' in data) {
      set([[time, 'clearTime' in data ? '' : el.value]])
      if (trigger) closePicker()
      else if ('clearTime' in data) slots.querySelector('[tabindex="0"]')?.focus()
    }
  }

  function onKey(event) {
    const el = event.target
    if (event.altKey || event.ctrlKey || event.metaKey || !el.matches('button')) return
    const arrows = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }
    const { key } = event
    if (grid?.contains(el)) {
      const size = months ? 3 : 7
      const col = [...grid.children].indexOf(el) % size
      const step = key === 'Home' ? -col : key === 'End' ? size - col - 1 :
        arrows[key] * (key === 'ArrowDown' || key === 'ArrowUp' ? size : 1)
      const page = key === 'PageDown' ? 1 : key === 'PageUp' ? -1 : 0
      if (!page && !Number.isFinite(step)) return
      event.preventDefault()
      const next = page ? moveDate(el.value, 0, page * (months || event.shiftKey ? 12 : 1))
        : moveDate(el.value, months ? 0 : step, months ? step : 0)
      if (!next) return
      cursor = clamp(next, min, max)
      monthGrid(true)
      paintRange(cursor)
    } else if (slots?.contains(el)) {
      if (!arrows[key] && key !== 'Home' && key !== 'End') return
      event.preventDefault()
      const items = [...slots.querySelectorAll('button')]
      const vertical = key === 'ArrowUp' || key === 'ArrowDown'
      const step = key === 'Home' ? 1 : key === 'End' ? -1 : arrows[key] * (vertical ? 3 : 1)
      let index = key === 'Home' ? 0 : key === 'End' ? items.length - 1 : items.indexOf(el) + step
      while (items[index]?.hasAttribute('aria-disabled')) index += step
      const target = items[index]
      if (!target) return
      slots.querySelector('[tabindex="0"]').tabIndex = -1
      target.tabIndex = 0
      target.focus()
    }
  }

  let preferredHeight
  function position() {
    const rect = trigger.parentElement.getBoundingClientRect()
    const bottom = innerHeight - rect.bottom - 14
    const top = rect.top - 14
    const width = panel.offsetWidth
    const side = Math.max(top, bottom) < preferredHeight &&
      (rect.right + width + 16 <= innerWidth || rect.left >= width + 16)
    const space = side ? innerHeight - 16 : Math.max(top, bottom, 200)
    panel.style.maxHeight = `${Math.min(innerHeight - 16, space)}px`
    const height = panel.offsetHeight
    const x = side ? rect.right + width + 16 <= innerWidth ? rect.right + 8 : rect.left - width - 8 : rect.left
    const y = side ? rect.top : bottom >= height || bottom >= top ? rect.bottom + 6 : rect.top - 6 - height
    panel.style.top = `${clamp(y, 8, innerHeight - height - 8)}px`
    panel.style.left = `${clamp(x, 8, innerWidth - width - 8)}px`
  }

  const listeners = new AbortController()
  const listen = (target, type, handler, capture = false) =>
    target?.addEventListener(type, handler, { signal: listeners.signal, capture })
  let popup
  if (trigger && 'showPopover' in panel) {
    trigger.hidden = false
    listen(panel, 'beforetoggle', event => {
      if (event.newState === 'open') {
        panel.style.maxHeight = ''
        panel.style.visibility = 'hidden'
      }
    })
    listen(panel, 'toggle', () => {
      popup?.abort()
      const open = panel.matches(':popover-open')
      trigger.setAttribute('aria-expanded', String(open))
      if (!open) return
      reset()
      preferredHeight = panel.offsetHeight
      position()
      panel.style.visibility = ''
      popup = new AbortController()
      window.addEventListener('resize', position, { signal: popup.signal })
      window.addEventListener('hashchange', () => panel.hidePopover(), { signal: popup.signal })
      document.addEventListener('scroll', position, { capture: true, signal: popup.signal })
      const current = panel.querySelector('[tabindex="0"]')
      current?.focus({ preventScroll: true })
      current?.scrollIntoView({ block: 'nearest' })
    })
  }
  listen(panel, 'click', onClick)
  listen(panel, 'keydown', onKey)
  if (end) {
    listen(grid, 'pointerover', event => paintRange(event.target.closest('button')?.value))
    listen(grid, 'pointerleave', () => paintRange())
  }
  listen(box, 'input', event => {
    if (sending) return
    if (event.target.type === 'date' && validDay(event.target.value)) {
      cursor = clamp(event.target.value, min, max)
      months = false
    }
    sync()
  })
  // A trusted reset click can drain microtasks before the form's default
  // action restores the inputs. Read the restored values in the next task.
  listen(find('input').form, 'reset', event => setTimeout(() => {
    if (!listeners.signal.aborted && !event.defaultPrevented) reset()
  }, 0))
  if (panel && (!trigger || !trigger.hidden)) panel.hidden = false
  reset()
  return () => {
    listeners.abort()
    popup?.abort()
    if (trigger) {
      if (panel.hidePopover && panel.matches(':popover-open')) panel.hidePopover()
      trigger.hidden = true
      trigger.setAttribute('aria-expanded', 'false')
    }
    if (panel) panel.hidden = true
    for (const input of box.querySelectorAll('input')) input.setCustomValidity('')
    status.textContent = ''
  }
}

const mounted = new WeakMap()
export function initPickers(root = document) {
  const boxes = [...root.querySelectorAll('.h-pick')]
  if (root.matches?.('.h-pick')) boxes.unshift(root)
  const handles = []
  for (const box of boxes) {
    if (mounted.has(box)) continue
    const dispose = setup(box)
    mounted.set(box, dispose)
    handles.push(() => {
      if (mounted.get(box) !== dispose) return
      mounted.delete(box)
      dispose()
    })
  }
  return () => handles.forEach(stop => stop())
}
