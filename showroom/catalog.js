import { copy, toast } from './ui.js'
import { componentRoute, composition, matches, normalize, searchRank } from './component-index.js'

const $ = (selector) => document.querySelector(selector)
const families = {
  CRM: ['crm', 'web-controls', 'reports', 'billing'],
  Controls: ['buttons', 'navigation', 'feedback', 'overlays'],
  Forms: ['forms', 'fields'],
  Data: ['data', 'charts', 'insights'],
  'Site blocks': ['promo', 'layout', 'media', 'illustrations'],
  'Field work': ['scheduling', 'garden', 'masonry', 'snow'],
}
const connected = new Set(['garden', 'masonry', 'snow'])
const workflowAliases = {
  '#crm/sales-pipeline': ['pipeline', 'deals', 'kanban'],
  '#crm/dispatch-inbox': ['inbox', 'messages'],
  '#crm/crew-day-sheet': ['day sheet', 'daysheet'],
  '#reports/operations-dashboard': ['dashboard', 'reports', 'analytics'],
  '#scheduling/visit-planner': ['schedule', 'planner', 'booking', 'appointments'],
  '#billing/invoice-worklist': ['invoices', 'invoice', 'receivables', 'collections'],
}
const featured = [
  'reports/operations-dashboard',
  'media/before-and-after',
  'buttons/button-variants',
  'charts/metrics-sparklines',
  'illustrations/weather-notice',
  'scheduling/crew-availability',
  'billing/aging-filters',
  'web-controls/opportunity-card',
  'reports/service-breakdown',
  'promo/split-intro',
  'forms/switches',
  'insights/contribution-donut',
  'reports/daily-comparison',
  'charts/striped-step-area',
  'data/activity-timeline',
  'fields/budget-radio-cards',
  'forms/inline-validation',
  'garden/plate-viewer',
]
const key = 'hudger.saved.v1'
const records = new Map()
let saved = new Set()
let category = 'All'
let visible = []
let layout = 'grid'
let returnCard

function describe(spec, nav) {
  const page = spec.closest('[data-page]')
  const group = page.dataset.page
  const label = nav.find((a) => a.hash === `#${group}`).textContent
  const title = spec.querySelector('h2').textContent
  const route = componentRoute(group, title)
  const code = spec.querySelector('.code-block code').textContent.trim()
  const description = spec.querySelector('p').textContent
  const category = Object.keys(families).find((k) => families[k].includes(group)) || 'More'
  const example = spec.querySelector('.view-source samp')?.textContent || ''
  const functions = [...`${code} ${example}`.matchAll(/\b(?:hudger(?:_web)?|apps)\.\w+/g)].map((m) => m[0])
  const aliases = workflowAliases[route] ?? []
  const text = normalize([title, label, category, ...functions, ...aliases, description].join(' '))
  const rank = featured.indexOf(route.slice(1))
  spec.dataset.route = route
  const card = $('#catalog-card').content.firstElementChild.cloneNode(true)
  card.dataset.route = route
  card.querySelector('a').href = route
  card.querySelector('strong').textContent = title
  card.querySelector('small').textContent = label
  card.querySelector('code').textContent = functions[0] || group
  for (const btn of card.querySelectorAll('button')) {
    btn.setAttribute('aria-label', `${btn.title}: ${title}`)
  }
  for (const b of spec.querySelectorAll('.spec-mode button')) {
    b.setAttribute('aria-pressed', String(b.dataset.action === 'preview'))
  }
  return {
    route,
    group,
    label,
    title,
    spec,
    card,
    code,
    text,
    aliases,
    functions,
    category,
    rank: rank < 0 ? Infinity : rank,
  }
}

// The miniature is a frozen copy of the actual sample. Its shadow boundary keeps
// IDs, radio groups and event delegation separate from the working components.
let previewSheet
let loadingSheet = false
async function loadPreviews() {
  if (loadingSheet) return
  loadingSheet = true
  try {
    // Serializing cssRules loses pending shorthand values when a longhand
    // overrides them (masks, variable fonts, etc.). Reuse the exact versioned
    // responses the page loaded instead, sharing one sheet across all previews.
    const links = [...document.querySelectorAll('head > link[rel=stylesheet]')]
    const sources = await Promise.all(links.map(async ({ href }) => {
      const response = await fetch(href, { mode: 'same-origin', cache: 'force-cache' })
      if (!response.ok) throw Error('Preview stylesheet unavailable')
      return response.text()
    }))
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(sources.join('\n') + `
      *, *::before, *::after { animation: none!important; transition: none!important }
      .frame { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%) scale(var(--scale));
        transform-origin: center; width: var(--width); container-type: inline-size; }
      .sample { padding: 0; pointer-events: none }
      .sample > .h-panel, .sample > .h-clay-update, .metrics > .h-panel { background: var(--surface); }
      .sample > .ctl-row { justify-content: center; }
      .sample > :last-child { margin-bottom: 0 }
      .frame.tall { top: 16px; transform: translateX(-50%) scale(var(--scale)); transform-origin: top }
      .frame.tall .sample { overflow: hidden }
      .frame.overview { width: var(--report-width, 580px) }
      .overview .h-report-period, .overview .h-report-ledger, .overview .h-report-inspect { display: none }
      .overview .h-report { gap: 14px }
      .overview .h-report-panels { gap: 14px }
      .overview .h-comparison-chart { height: 143px; margin-block: 16px 10px }
      .overview .h-report-plot, .overview .h-report-mix { padding: 12px 18px }
      .overview .h-service-share { padding-block: 6px; gap: 6px }
      .overview .h-indicator { padding-block: 12px }
      .mix .h-report-caption { display: none }
      .mix .h-service-share { padding-block: 8px }
      @container (max-width: 760px) {
        .overview .h-report-mix, .overview .h-indicator:nth-child(n+3) { display: none }
      }
      .frame.picture { inset: 0; width: 100%; transform: none }
      .picture .sample, .picture .h-reveal, .picture .h-reveal img { height: 100% }
      .picture .h-reveal { --split: var(--preview-edge, 50%)!important; border-radius: 0 }
      .picture .h-reveal figcaption { display: none }
      .picture .h-reveal img { aspect-ratio: auto; min-height: 0 }
      @media (prefers-reduced-motion: no-preference) {
        .picture .h-reveal img + img { transition: clip-path var(--reveal) var(--ease)!important }
        .picture .h-reveal div { transition: left var(--reveal) var(--ease)!important }
      }
      .frame.button-set .ctl-row { display: grid; grid-template-columns: repeat(2, 1fr); }
      .button-set .ctl-row :nth-child(3) { display: none }
      .frame.deal .h-deal { background: var(--surface); border: 1px solid var(--line); border-radius: var(--md); padding: 16px; }
    `)
    previewSheet = sheet
  } catch {
    toast('Could not load previews. Switch to List or reload the page.')
    return
  } finally {
    loadingSheet = false
  }
  // A filter, layout or route may have changed while loading.
  makePreviews()
}

function makePreviews() {
  if ($('#catalog').hidden || layout === 'list') return
  if (!previewSheet) {
    void loadPreviews()
    return
  }
  for (const { card, spec, group, route } of visible) {
    const target = card.querySelector('.catalog-art')
    if (target.shadowRoot) continue
    const root = target.attachShadow({ mode: 'open' })
    root.adoptedStyleSheets = [previewSheet]
    const frame = document.createElement('div')
    frame.className = 'frame'
    if (route === '#reports/operations-dashboard') frame.classList.add('overview')
    if (route === '#reports/service-breakdown') frame.classList.add('mix')
    if (route === '#media/before-and-after') frame.classList.add('picture')
    if (route === '#buttons/button-variants') frame.classList.add('button-set')
    if (route === '#web-controls/opportunity-card') frame.classList.add('deal')
    const sample = spec.querySelector('.sample').cloneNode(true)
    sample.hidden = false
    // Show the lead example instead of shrinking a whole collection to thumbnail size.
    for (const selector of ['.metrics', '.garden-cards', '.h-photo-grid']) {
      const set = sample.querySelector(selector)
      if (set) {
        set.style.gridTemplateColumns = '1fr'
        if (set.firstElementChild) set.replaceChildren(set.firstElementChild)
      }
    }
    const compact = /\/(metrics-sparklines|specimen-card|opportunity-card|button-variants)$/.test(route)
    const wide = ['masonry', 'snow', 'promo', 'layout', 'garden', 'insights', 'crm', 'reports', 'scheduling', 'billing'].includes(group)
      && route !== '#reports/service-breakdown'
    frame.style.setProperty('--width', (compact ? 305 : wide ? 600 : 420) + 'px')
    frame.append(sample)
    root.append(frame)
  }
  fitPreviews()
}

function fitPreviews() {
  if (!previewSheet || $('#catalog').hidden || layout === 'list') return
  // Measure in one batch before changing any styles. Also works before first paint
  // (print, reduced motion, background tabs), not just in an observer callback.
  const boxes = visible.map(({ card }) => {
    const host = card.querySelector('.catalog-art')
    const frame = host.shadowRoot.firstElementChild
    const width = (host.clientWidth - 44) / frame.offsetWidth
    const height = (host.clientHeight - 38) / frame.offsetHeight
    const fit = frame.matches('.overview, .mix')
    const scale = Math.min(1, width, fit ? height : Math.max(width * 0.72, height))
    return { frame, scale, tall: frame.offsetHeight * scale > host.clientHeight - 8 }
  })
  for (const { frame, scale, tall } of boxes) {
    frame.style.setProperty('--scale', scale)
    frame.classList.toggle('tall', tall)
  }
}

function mark(record) {
  const on = saved.has(record.route)
  for (const scope of [record.card, record.spec]) {
    const b = scope.querySelector('[data-action=save-spec]')
    b.setAttribute('aria-pressed', String(on))
    b.title = on ? 'Remove from saved' : 'Save component'
    b.setAttribute('aria-label', `${b.title}: ${record.title}`)
  }
  $('#catalog-saved span').textContent = saved.size
}

function found(record, query) {
  if (query.includes('_') || query.includes('hudger.')) {
    return (
      normalize(record.title) === normalize(query) ||
      record.functions.some((fn) => fn.toLowerCase().includes(query.toLowerCase()))
    )
  }
  return matches(record.text, query)
}

function filter() {
  const query = $('#catalog-query').value.trim()
  const shelf = category === 'Saved'
  $('#catalog-select').value = category
  for (const b of document.querySelectorAll('#catalog-filters button, #catalog-saved')) {
    b.setAttribute('aria-pressed', String(b.dataset.filter === category))
  }
  const list = shelf ? [...saved].map((route) => records.get(route)) : [...records.values()]
  visible = list.filter((r) => (category === 'All' || shelf || category === r.category) && found(r, query))
  const featured = category === 'All' && !query
  if (featured) visible.sort((a, b) => a.rank - b.rank)
  if (query && !shelf) visible.sort((a, b) => searchRank(a, query) - searchRank(b, query))
  $('.catalog-gallery').classList.toggle('featured', featured)
  $('.catalog-gallery').replaceChildren(...visible.map((r) => r.card))
  makePreviews()
  $('#catalog-assembly').hidden = !shelf || !visible.length
  const count = visible.length
  const groups = new Set(visible.map((item) => item.group)).size
  const feedback = `${count} ${count === 1 ? 'example' : 'examples'} in ${groups} ${groups === 1 ? 'collection' : 'collections'}`
  $('#catalog-lead').textContent = feedback
  $('.catalog-result').textContent = feedback
  const empty = $('.catalog-empty')
  empty.hidden = !!visible.length
  if (!visible.length) {
    const first = shelf && !saved.size
    empty.querySelector('h2').textContent = first ? 'No saved components yet' : 'No matching components'
    empty.querySelector('p').textContent = first
      ? 'Use the bookmark on a component to keep its Blood snippet here.'
      : 'Try a shorter name or a different category.'
  }
}

function setLayout(value) {
  layout = value === 'list' ? 'list' : 'grid'
  $('.catalog-gallery').dataset.layout = layout
  for (const b of document.querySelectorAll('.catalog-layout button'))
    b.setAttribute('aria-pressed', String(b.dataset.layout === layout))
  makePreviews()
}

function handleClick(e) {
  const link = e.target.closest('.catalog-card a')
  if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    returnCard = { link, scroll: window.scrollY }
  }
  if (e.target.closest('#rail a, .mobile-mark, .h-command-results')) returnCard = undefined
  const b = e.target.closest('button')
  if (!b) return
  const action = b.dataset.action
  if (b.closest('.catalog-layout')) {
    setLayout(b.dataset.layout)
    try { localStorage.setItem('hudger.catalog.layout', layout) } catch {}
    return
  }
  if (b.dataset.filter || action === 'clear-filter') {
    category = b.dataset.filter === 'Saved' && category === 'Saved' ? 'All' : b.dataset.filter || 'All'
    if (action === 'clear-filter') $('#catalog-query').value = ''
    filter()
    if (action === 'clear-filter') $('#catalog-query').focus()
    return
  }
  if (action === 'copy-selection') {
    copy(composition(visible.map((r) => r.code)))
    return
  }
  const record = records.get(b.closest('[data-route]')?.dataset.route)
  if (!record) return
  const { route } = record
  if (action === 'share-spec') copy(new URL(route, location.href).href)
  if (action === 'copy-spec') copy(record.code)
  if (action === 'save-spec') {
    if (saved.has(route)) saved.delete(route)
    else saved.add(route)
    try {
      localStorage.setItem(key, JSON.stringify([...saved]))
    } catch {
      toast('Bookmarks are only available in this tab.')
    }
    mark(record)
    if (category === 'Saved') {
      const inList = b.closest('.catalog-card')
      const pos = visible.indexOf(record)
      filter()
      if (inList) {
        const next = visible[pos] || visible[pos - 1]
        const target = next?.card.querySelector('[data-action=save-spec]') || $('#catalog-saved')
        target.focus({ preventScroll: true })
      }
    }
  }
}

export function initCatalog(nav) {
  for (const link of nav) {
    const page = $(`article[data-page="${link.hash.slice(1)}"]`)
    if (!page) continue
    for (const spec of page.querySelectorAll('section.spec')) {
      const record = describe(spec, nav)
      records.set(record.route, record)
    }
  }
  try {
    const stored = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(stored)) saved = new Set(stored.filter((id) => records.has(id)))
  } catch {}
  for (const record of records.values()) {
    mark(record)
  }
  try { setLayout(localStorage.getItem('hudger.catalog.layout')) } catch {}
  for (const label of new Set(['All', ...[...records.values()].map((r) => r.category)])) {
    const button = document.createElement('button')
    button.textContent = button.dataset.filter = label
    $('#catalog-filters').append(button)
    $('#catalog-select').add(new Option(label, label))
  }
  $('#catalog-select').onchange = (e) => {
    category = e.target.value
    filter()
  }
  $('#catalog-select').add(new Option('Saved', 'Saved'))
  $('#catalog-saved').dataset.filter = 'Saved'
  $('#catalog-query').addEventListener('input', filter)
  $('#catalog-query').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && visible.length) location.hash = visible[0].route
  })
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || $('#catalog').hidden ||
        $('dialog[open]') || $('#canvas').inert || e.target.closest('input, textarea, select, [contenteditable]')) return
    e.preventDefault()
    $('#catalog-query').focus()
  })
  document.addEventListener('click', handleClick)
  window.addEventListener('resize', fitPreviews)
  window.addEventListener('load', fitPreviews)
  document.fonts.ready.then(fitPreviews)
  filter()
}

export function componentSearch(query) {
  const hits = []
  for (const r of records.values()) {
    const rank = searchRank(r, query)
    if (Number.isFinite(rank)) hits.push({ route: r.route, title: r.title, detail: r.label, rank })
  }
  return hits.sort((a, b) => a.rank - b.rank)
}

export function componentInfo(route) {
  const r = records.get(route)
  return r && { route, title: r.title, detail: r.label }
}

export function openSaved() {
  returnCard = undefined
  category = 'Saved'
  $('#catalog-query').value = ''
  filter()
  if (location.hash !== '#components') location.hash = '#components'
  else {
    window.scrollTo(0, 0)
    $('#catalog-saved').focus()
  }
}

export function restoreCatalog() {
  if (!returnCard || $('#catalog').hidden) return false
  const { link, scroll } = returnCard
  returnCard = undefined
  if (!link.isConnected) return false
  window.scrollTo(0, scroll)
  link.focus({ preventScroll: true })
  const rect = link.getBoundingClientRect()
  if (rect.top < 0 || rect.bottom > innerHeight) link.scrollIntoView({ block: 'center' })
  return true
}

export function showComponent() {
  makePreviews()
  const current = records.get(location.hash)
  const path = $('.component-path')
  path.hidden = !current
  $('.crumb').hidden = !!current
  for (const r of records.values()) {
    r.spec.hidden = !!current && current.group === r.group && !connected.has(r.group) && r !== current
  }
  for (const page of document.querySelectorAll('.docs')) page.classList.remove('single-component')
  if (!current) return
  const page = current.spec.closest('.docs')
  const all = [...records.values()].filter((r) => r.group === current.group)
  const index = all.indexOf(current)
  const back = path.querySelector('[data-collection]')
  back.textContent = current.label
  back.href = `#${current.group}`
  for (const [selector, offset] of [
    ['[data-prev]', -1],
    ['[data-next]', 1],
  ]) {
    const neighbor = all[(index + offset + all.length) % all.length]
    const a = path.querySelector(selector)
    a.hidden = all.length < 2
    a.href = neighbor.route
    a.title = `${offset < 0 ? 'Previous' : 'Next'}: ${neighbor.title}`
  }
  document.title = `${current.title} · ${current.label} · Hudger UI Kit`
  if (connected.has(current.group)) current.spec.scrollIntoView({ block: 'start' })
  else page.classList.add('single-component')
}
