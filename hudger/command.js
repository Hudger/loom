// One command menu can serve a static set of Blood commands or a local live
// index. A result carries a host key; it never becomes a URL or executable HTML.
export function initCommands(dialog, options = {}) {
  const input = dialog.querySelector('[role=combobox]')
  const list = dialog.querySelector('[role=listbox]')
  const status = dialog.querySelector('[role=status]')
  const empty = dialog.querySelector('.h-command-empty')
  const stock = [...dialog.querySelector('template').content.children].map((row) => ({
    ...row.dataset,
    title: row.querySelector('span').textContent,
    icon: row.querySelector('svg'),
  }))
  const find = options.find ?? ((query) => {
    const words = query.toLowerCase().split(/\s+/)
    return stock.filter(({ title, group, detail, keywords }) => {
      const haystack = `${title} ${group} ${detail} ${keywords}`.toLowerCase()
      return words.every((word) => haystack.includes(word))
    })
  })

  let matches = []
  let rows = []
  let active = -1
  function highlight(index, reveal = false) {
    if (!rows.length) return
    rows[active]?.setAttribute('aria-selected', 'false')
    active = (index + rows.length) % rows.length
    const row = rows[active]
    row.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', row.id)
    if (reveal) row.scrollIntoView({ block: 'nearest' })
  }

  function results() {
    const query = input.value.trim()
    matches = find(query)
    active = -1
    input.removeAttribute('aria-activedescendant')
    const body = document.createDocumentFragment()
    let group
    let target
    rows = matches.map(({ group: label, icon, title, detail }, index) => {
      if (index === 0 || group !== label) {
        group = label
        target = body
        if (group) {
          target = body.appendChild(document.createElement('div'))
          target.setAttribute('role', 'group')
          target.setAttribute('aria-label', group)
          const heading = target.appendChild(document.createElement('div'))
          heading.className = 'h-command-label'
          heading.setAttribute('aria-hidden', 'true')
          heading.textContent = group
        }
      }
      const row = target.appendChild(document.createElement('div'))
      row.id = `${list.id}-${index}`
      row.dataset.index = index
      row.setAttribute('role', 'option')
      row.setAttribute('aria-selected', 'false')
      if (icon) row.append(icon.cloneNode(true))
      row.appendChild(document.createElement('span')).textContent = title
      if (detail) row.appendChild(document.createElement('small')).textContent = detail
      return row
    })
    list.replaceChildren(body)
    list.scrollTop = 0
    empty.hidden = rows.length !== 0
    status.textContent = `${rows.length} ${rows.length === 1 ? 'result' : 'results'}`
    highlight(0)
  }

  function pick(index, event) {
    const result = matches[index]
    if (!result) return
    dialog.close()
    options.select?.(result, event)
  }
  function keydown(event) {
    if (event.isComposing || event.altKey || event.shiftKey) return
    if (event.key === 'Enter') {
      event.preventDefault()
      pick(active, event)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      highlight(active + (event.key === 'ArrowDown' ? 1 : -1), true)
    }
  }

  const controller = new AbortController()
  const bind = (node, type, fn) => node.addEventListener(type, fn, { signal: controller.signal })
  bind(input, 'input', results)
  bind(input, 'keydown', keydown)
  bind(list, 'pointermove', (event) => {
    if (event.pointerType !== 'mouse' || (!event.movementX && !event.movementY)) return
    const row = event.target.closest('[role=option]')
    if (row && Number(row.dataset.index) !== active) highlight(Number(row.dataset.index))
  })
  bind(list, 'mousedown', (event) => event.preventDefault())
  bind(list, 'click', (event) => {
    const row = event.target.closest('[role=option]')
    if (row) pick(Number(row.dataset.index), event)
  })
  bind(dialog.querySelector('[data-command-close]'), 'click', () => dialog.close())
  bind(dialog, 'click', (event) => {
    if (event.target !== dialog) return
    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
      dialog.close()
  })
  bind(dialog, 'close', () => {
    if (dialog.open) return
    input.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
  })

  return {
    open() {
      if (dialog.open || controller.signal.aborted) return
      input.value = ''
      results()
      input.setAttribute('aria-expanded', 'true')
      dialog.showModal()
      input.focus({ preventScroll: true })
    },
    destroy() {
      dialog.close()
      input.setAttribute('aria-expanded', 'false')
      input.removeAttribute('aria-activedescendant')
      controller.abort()
    },
  }
}