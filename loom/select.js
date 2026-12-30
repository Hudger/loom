// Keep the original select as the only form control. Delegate opening so
// options added by a dialog, a template or a Canvas render count immediately.
const owners = new WeakMap()
let sequence = 0
const fold = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function searchable(select) {
  return !select.multiple && select.size <= 1 && select.options.length >= 10 && !select.matches(':disabled')
}

function fieldName(select) {
  const label = select.labels?.[0]?.cloneNode(true)
  label?.querySelectorAll('select, code, [aria-hidden=true]').forEach(node => node.remove())
  return select.getAttribute('aria-label') || label?.textContent.trim() || select.name || 'options'
}

function popup(select, query, release) {
  const id = `hudger-options-${++sequence}`
  const name = fieldName(select)
  const menu = document.createElement('div')
  menu.className = 'h-select-menu'
  menu.popover = 'manual'
  menu.dir = getComputedStyle(select).direction
  const header = menu.appendChild(document.createElement('div'))
  header.className = 'h-select-search'
  const input = header.appendChild(document.createElement('input'))
  input.type = 'search'
  input.autocomplete = 'off'
  input.spellcheck = false
  input.placeholder = 'Search options…'
  input.value = query
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-label', `Search ${name}`)
  input.setAttribute('aria-autocomplete', 'list')
  input.setAttribute('aria-expanded', 'true')
  input.setAttribute('aria-controls', id)
  const list = menu.appendChild(document.createElement('div'))
  list.id = id
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-label', name)
  const status = menu.appendChild(document.createElement('div'))
  status.setAttribute('role', 'status')
  const host = select.closest('dialog[open], [popover]') || document.body
  host.append(menu)
  const controller = new AbortController()
  const { signal } = controller
  const listen = (el, type, handler, capture = false) => el?.addEventListener(type, handler, { signal, capture })
  const previous = select.getAttribute('aria-expanded')
  let choices = []
  let active = -1

  function close(restore = false) {
    if (signal.aborted) return
    controller.abort()
    resize.disconnect()
    observer.disconnect()
    menu.remove()
    if (previous == null) select.removeAttribute('aria-expanded')
    else select.setAttribute('aria-expanded', previous)
    release()
    if (restore && select.isConnected) select.focus({ preventScroll: true })
  }

  function position() {
    const rect = select.getBoundingClientRect()
    if (!rect.width || !rect.height || select.closest('[inert]')) return close()
    const view = window.visualViewport
    const left = (view?.offsetLeft || 0) + 8
    const top = (view?.offsetTop || 0) + 8
    const right = left + (view?.width || innerWidth) - 16
    const bottom = top + (view?.height || innerHeight) - 16
    const width = Math.min(right - left, Math.max(256, rect.width))
    const x = menu.dir === 'rtl' ? rect.right - width : rect.left
    const below = bottom - rect.bottom - 5
    const over = rect.top - top - 5
    const above = below < 300 && over > below
    menu.classList.toggle('opens-above', above)
    const space = Math.min(360, bottom - top, Math.max(145, above ? over : below))
    menu.style.width = `${width}px`
    menu.style.maxHeight = `${space}px`
    menu.style.left = `${Math.max(left, Math.min(x, right - width))}px`
    const y = above ? rect.top - 5 - menu.offsetHeight : rect.bottom + 5
    menu.style.top = `${Math.max(top, Math.min(y, bottom - menu.offsetHeight))}px`
  }

  function highlight(index, reveal = false) {
    choices[active]?.row.classList.remove('is-active')
    active = index
    const item = choices[active]
    if (!item) return input.removeAttribute('aria-activedescendant')
    item.row.classList.add('is-active')
    input.setAttribute('aria-activedescendant', item.row.id)
    if (reveal) item.row.scrollIntoView({ block: 'nearest' })
  }

  function filter() {
    if (!searchable(select)) return close(true)
    const terms = fold(input.value.trim()).split(/\s+/)
    const body = document.createDocumentFragment()
    choices = []
    let group
    let parent = body
    let count = 0
    for (const option of select.options) {
      const section = option.closest('optgroup')
      if (option.hidden || section?.hidden) continue
      const text = fold(`${section?.label || ''} ${option.label}`)
      if (!terms.every(word => text.includes(word))) continue
      if (section !== group) {
        group = section
        parent = body
        if (group) {
          parent = body.appendChild(document.createElement('div'))
          parent.setAttribute('role', 'group')
          parent.setAttribute('aria-label', group.label)
        }
      }
      const row = parent.appendChild(document.createElement('div'))
      row.id = `${id}-${option.index}`
      row.setAttribute('role', 'option')
      row.setAttribute('aria-selected', String(option.selected))
      row.textContent = option.label
      if (option.matches(':disabled')) row.setAttribute('aria-disabled', 'true')
      else {
        row.dataset.choice = choices.length
        choices.push({ option, row })
      }
      count++
    }
    list.replaceChildren(body)
    list.scrollTop = 0
    status.hidden = count > 0
    status.textContent = count ? '' : 'No matching options'
    position()
    const current = input.value ? -1 : choices.findIndex(item => item.option.selected)
    highlight(choices.length ? Math.max(0, current) : -1, true)
  }

  function commit(index) {
    if (!select.isConnected || select.closest('[inert]') || !searchable(select)) return close()
    const option = choices[index]?.option
    if (!option || option.closest('select') !== select || option.matches(':disabled') || option.closest('[hidden]')) return
    const changed = !option.selected
    select.selectedIndex = option.index
    close(true)
    if (!changed) return
    select.dispatchEvent(new Event('input', { bubbles: true }))
    select.dispatchEvent(new Event('change', { bubbles: true }))
  }

  const resize = new ResizeObserver(position)
  resize.observe(select)
  const observer = new MutationObserver(filter)
  observer.observe(select, { childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ['disabled', 'hidden', 'label', 'selected', 'multiple', 'size'] })
  listen(input, 'input', filter)
  listen(input, 'keydown', event => {
    if (event.isComposing) return
    if (event.key === 'Tab') return close(true)
    if (!['Escape', 'Enter', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') return close(true)
    if (event.key === 'Enter') return commit(active)
    const n = choices.length
    if (n) highlight((active + (event.key === 'ArrowDown' ? 1 : -1) + n) % n, true)
  })
  listen(list, 'mousedown', event => event.preventDefault())
  listen(list, 'pointermove', event => {
    const row = event.target.closest('[data-choice]')
    if (row && event.pointerType === 'mouse' && (event.movementX || event.movementY))
      highlight(Number(row.dataset.choice))
  })
  listen(list, 'click', event => {
    const row = event.target.closest('[data-choice]')
    if (row) commit(Number(row.dataset.choice))
  })
  const dismiss = event => {
    if (!menu.contains(event.target) && event.target !== select) close()
  }
  listen(document, 'pointerdown', dismiss, true)
  listen(document, 'focusin', dismiss, true)
  listen(document, 'scroll', event => { if (!menu.contains(event.target)) position() }, true)
  listen(window, 'resize', position)
  listen(window.visualViewport, 'resize', position)
  listen(window.visualViewport, 'scroll', position)
  listen(window, 'hashchange', () => close())
  listen(select.form, 'reset', () => close())
  listen(host, 'close', () => close())
  select.setAttribute('aria-expanded', 'true')
  menu.showPopover()
  filter()
  input.focus({ preventScroll: true })
  return { select, close }
}

export function initSelects(root = document) {
  if (owners.has(root) || !('showPopover' in HTMLElement.prototype)) return () => {}
  const controller = new AbortController()
  let current
  function handle(event) {
    const select = event.target
    if (event.defaultPrevented || !(select instanceof HTMLSelectElement) || !searchable(select)) return
    let query = ''
    if (event.type === 'keydown') {
      if (event.ctrlKey || event.metaKey || event.isComposing) return
      if (![' ', 'Enter', 'ArrowDown', 'ArrowUp', 'F4'].includes(event.key)) {
        if (event.altKey || event.key.length !== 1) return
        query = event.key
      }
    } else if (event.button !== 0) return
    event.preventDefault()
    // Suppress the platform menu on press; open on release so a touch scroll
    // doesn't accidentally pick an option under the finger.
    if (event.type === 'mousedown') return
    if (current?.select === select) return current.close(true)
    current?.close()
    current = popup(select, query, () => { current = null })
  }
  for (const type of ['mousedown', 'click', 'keydown'])
    root.addEventListener(type, handle, { signal: controller.signal })
  owners.set(root, controller)
  return () => {
    if (owners.get(root) !== controller) return
    controller.abort()
    current?.close()
    owners.delete(root)
  }
}
