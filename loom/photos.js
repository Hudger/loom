export function initPhotos(root) {
  const cards = [...root.querySelectorAll('.h-photo')]
  const tools = root.querySelector('.h-photo-tools')
  const search = tools.querySelector('input')
  const group = tools.querySelector('select')
  const empty = root.querySelector('.h-photo-reset')
  const dialog = root.querySelector('dialog')
  const image = dialog.querySelector('img')
  const figure = dialog.querySelector('figure')
  const meta = dialog.querySelector('.h-photo-meta')
  const link = meta.querySelector('a')
  const previous = dialog.querySelector('[data-action=photo-prev]')
  const next = dialog.querySelector('[data-action=photo-next]')
  const zoom = dialog.querySelector('[data-action=photo-zoom]')
  const groups = new Set(cards.map((card) => card.dataset.group).filter(Boolean))
  for (const name of groups) group.add(new Option(name, name))
  group.hidden = groups.size < 2
  let visible = cards
  let current = 0

  function applyFilters() {
    const terms = search.value.toLowerCase().trim().split(/\s+/)
    visible = cards.filter((card) => {
      const text = `${card.textContent} ${card.dataset.description}`.toLowerCase()
      card.hidden =
        (group.value && group.value !== card.dataset.group) || !terms.every((term) => text.includes(term))
      return !card.hidden
    })
    tools.querySelector('output').value = `${visible.length} ${visible.length === 1 ? 'photo' : 'photos'}`
    empty.hidden = visible.length > 0
  }

  function setZoom(enabled) {
    zoom.setAttribute('aria-pressed', String(enabled))
    figure.classList.toggle('h-zoomed', enabled)
    figure.tabIndex = enabled ? 0 : -1
    if (enabled) figure.focus({ preventScroll: true })
    if (!enabled) figure.scrollTo(0, 0)
  }

  function show(index) {
    if (!visible.length) return
    current = (index + visible.length) % visible.length
    const card = visible[current]
    const title = card.querySelector('strong').textContent
    image.alt = card.dataset.description || title
    image.src = card.href
    meta.querySelector('strong').textContent = title
    link.hidden = !card.dataset.source
    if (link.hidden) link.removeAttribute('href')
    else link.href = card.dataset.source
    dialog.querySelector('output').value = `${current + 1} / ${visible.length}`
    dialog.querySelector('a').href = card.href
    previous.disabled = next.disabled = visible.length < 2
    setZoom(false)
    if (!dialog.open) dialog.showModal()
  }

  root.querySelector('.h-photo-grid').addEventListener('click', (e) => {
    const card = e.target.closest('.h-photo')
    if (!card || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    show(visible.indexOf(card))
  })
  dialog.querySelector('[data-action=photo-close]').onclick = () => dialog.close()
  zoom.onclick = () => setZoom(!figure.classList.contains('h-zoomed'))
  previous.onclick = () => show(current - 1)
  next.onclick = () => show(current + 1)
  dialog.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (figure.classList.contains('h-zoomed')) {
      const direction = { ArrowLeft: [-90, 0], ArrowRight: [90, 0], ArrowUp: [0, -90], ArrowDown: [0, 90] }[
        e.key
      ]
      if (direction) {
        e.preventDefault()
        figure.scrollBy(...direction)
      }
      return
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      show(current + (e.key === 'ArrowRight' ? 1 : -1))
    }
  }
  dialog.onclick = (e) => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      dialog.close()
  }
  search.oninput = group.onchange = applyFilters
  empty.querySelector('button').onclick = () => {
    search.value = group.value = ''
    applyFilters()
    search.focus()
  }
  tools.hidden = false
  applyFilters()
}
