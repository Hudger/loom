import { toast, copy } from './ui.js'
import { initDispatch } from './dispatch.js'
import { initGallery } from './gallery.js'
import { initLanding } from './landing.js'
import { initMotion } from './motion.js'
import { initRecords } from './records.js'
import { initContrast } from './contrast.js'
import { initMedia } from './media.js'
import { initPhotos } from './photos.js'
import { initBloom } from './bloom.js'
import { initStorm } from './storm.js'
import { initMasonry } from './masonry.js'
import { initCare } from './care.js'
import { initCatalog, restoreCatalog, showComponent } from './catalog.js'
import { initCommands } from './command.js'
import { initFinder } from './finder.js'
import { initFields } from './fields.js'
import { initPickers } from './pickers.js'
import { initPlots } from './plot.js'
import { initClayLab } from './clay_lab.js'
import { initCanvasLab } from './canvas_lab.js'
import { initSidebar } from './sidebar.js'
import { themeSwitcher } from './palette.js'

const $ = (selector) => document.querySelector(selector)
const all = (selector) => [...document.querySelectorAll(selector)]
const nav = all('#rail .h-sidebar-full a')
const sidebar = initSidebar($('#rail'), { storageKey: 'hudger.kit.sidebar' })
const templates = all('[data-template]')
const source = $('#source')
const menu = matchMedia('(max-width:980px)')
let current = 'dispatch'
let picker
let sourceRequest
let storm

function themeState() {
  const dark = document.documentElement.dataset.theme === 'dark'
  const control = $('[data-action=theme]')
  control.setAttribute('aria-pressed', String(dark))
  control.title = dark ? 'Switch to light' : 'Switch to dark'
}
themeState()
const switchTheme = themeSwitcher(mode => {
  themeState()
  const url = new URL(location.href)
  if (url.searchParams.has('theme')) {
    url.searchParams.set('theme', mode)
    history.replaceState(history.state, '', url)
  }
  try { localStorage.setItem('hudger.theme', mode) } catch { /* Session only. */ }
})

function selectDemo(name) {
  current = name
  $('#choose-demo').value = name
  for (const demo of templates) demo.hidden = demo.dataset.template !== name
  for (const tab of all('[data-demo]')) tab.setAttribute('aria-pressed', String(tab.dataset.demo === name))
}
$('#choose-demo').onchange = (e) => {
  sourceRequest?.abort()
  selectDemo(e.target.value)
}

function toggleRail(open) {
  const wasOpen = document.body.classList.contains('open')
  if (open) document.body.classList.add('drawer-motion')
  document.body.classList.toggle('open', open)
  $('#canvas').inert = open
  $('.toolbar [data-action=menu]').setAttribute('aria-expanded', String(open))
  if (open) {
    $('#rail a').focus({ preventScroll: true })
    sidebar.revealCurrent()
  } else if (wasOpen && menu.matches) $('.toolbar [data-action=menu]').focus({ preventScroll: true })
}
$('.toolbar [data-action=menu]').setAttribute('aria-controls', 'rail')
$('.toolbar [data-action=menu]').setAttribute('aria-expanded', 'false')
menu.onchange = () => {
  document.body.classList.remove('drawer-motion')
  toggleRail(false)
}
function route() {
  const section = location.hash.split('/')[0]
  const link = nav.find((a) => a.hash === section) || nav[0]
  const slug = link.hash.slice(1)
  sidebar.select(link.getAttribute('href'))
  if ($(`[data-page="${slug}"] [data-bw-island]`)) {
    import('./blood-boot.min.js').catch(() => {
      toast('Could not load Blood Web. Reload to try again.')
    })
  }
  if (slug !== 'snow') storm?.pause()
  const full = templates.some((t) => t.dataset.template === slug)
  for (const dialog of all('dialog[open]')) dialog.close()
  if (document.body.classList.contains('open')) toggleRail(false)
  $('.crumb strong').textContent = link.textContent
  document.title = `${link.textContent} · Hudger UI Kit`
  $('main > .hero').hidden = slug !== 'overview'
  $('#templates').hidden = slug !== 'overview' && !full
  $('#templates').classList.toggle('expanded', full)
  const expand = $('[data-action=expand]')
  expand.title = full ? 'Back to overview' : 'Expand template'
  expand.setAttribute('aria-label', expand.title)
  if (full) selectDemo(slug)
  for (const page of all('article[data-page]')) page.hidden = page.dataset.page !== slug
  if (slug === 'clay') initClayLab($('[data-page=clay]'))
  if (slug === 'generative') initCanvasLab($('[data-page=generative]'))
  if (slug === 'illustrations') {
    for (const img of all('[data-page=illustrations] .h-clay img')) img.loading = 'eager'
  }
  if (slug === 'icons' && !picker) {
    picker = import('./picker.js')
      .then((mod) => mod.initPicker(copy))
      .catch(() => {
        picker = null
        $('#icon-count').textContent = 'Icons unavailable. Reopen this page to retry.'
      })
  }
  window.scrollTo(0, 0)
  showComponent()
}

function openSearch() {
  if ($('dialog[open]')) return
  sidebar.dismiss()
  if (document.body.classList.contains('open')) toggleRail(false)
  finder.open()
}

async function showSource() {
  sourceRequest?.abort()
  const request = new AbortController()
  sourceRequest = request
  try {
    const res = await fetch(`assets/${current}.blood`, { signal: request.signal, cache: 'no-cache' })
    if (!res.ok) throw Error('Source unavailable')
    const code = await res.text()
    if (request.signal.aborted) return
    $('#source code').textContent = code
    source.showModal()
    $('#source pre').scrollTop = 0
  } catch (err) {
    if (!request.signal.aborted) toast('Unable to load this example. Try again.')
  }
}

document.addEventListener('keydown', (e) => {
  if (!e.isComposing && !e.altKey && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    openSearch()
  }
  if (e.key === 'Escape' && document.body.classList.contains('open')) toggleRail(false)
})
document.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-demo]')
  if (tab) {
    sourceRequest?.abort()
    selectDemo(tab.dataset.demo)
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  if (e.target.closest('#rail a') && document.body.classList.contains('open')) toggleRail(false)
  if (e.target === source) {
    const bounds = e.target.getBoundingClientRect()
    if (
      e.clientX < bounds.left ||
      e.clientX > bounds.right ||
      e.clientY < bounds.top ||
      e.clientY > bounds.bottom
    )
      e.target.close()
  }
  const btn = e.target.closest('[data-action]')
  if (!btn) return
  const action = btn.dataset.action
  if (btn.closest('.spec-mode')) {
    const bar = btn.closest('.spec-bar')
    const preview = action === 'preview'
    bar.nextElementSibling.hidden = !preview
    bar.nextElementSibling.nextElementSibling.hidden = preview
    for (const b of btn.parentElement.children) {
      b.classList.toggle('h-soft', b === btn)
      b.classList.toggle('h-ghost', b !== btn)
      b.setAttribute('aria-pressed', String(b === btn))
    }
    return
  }
  switch (action) {
    case 'theme':
      switchTheme()
      break
    case 'search':
      openSearch()
      break
    case 'close-source':
      source.close()
      break
    case 'menu':
      toggleRail(true)
      break
    case 'close-menu':
      toggleRail(false)
      break
    case 'expand':
      location.hash = $('#templates').classList.contains('expanded') ? 'overview' : current
      break
    case 'code':
      if (btn.closest('.tools')) showSource()
      break
    case 'copy-code':
      copy(btn.closest('.code-block').querySelector('code, samp').textContent.trim())
      break
  }
})

selectDemo(current)
initPickers(document)
initCatalog(nav)
const finder = initFinder(nav)
const jobs = initCommands($('#job-actions'), {
  select(item) {
    $('[data-job-choice]').textContent = `Selected: ${item.title} · ${item.key}`
  },
})
$('[data-job-commands]').onclick = () => jobs.open()
initFields(document)
initPlots(document)
window.addEventListener('hashchange', () => {
  sourceRequest?.abort()
  route()
  if (!restoreCatalog()) $('main').focus({ preventScroll: true })
})
route()
initMotion()
initGallery({ demo: true })
initMedia(document)
all('.h-photos').forEach(initPhotos)
initBloom($('[data-page=garden]'))
storm = initStorm($('[data-page=snow]'))
try {
  const { instance } = await WebAssembly.instantiateStreaming(fetch(import.meta.resolve('./hudger.wasm')), {})
  instance.exports.__wasm_call_ctors?.()
  initContrast($('.h-contrast'), instance.exports)
  initCare($('[data-page=integrations] .h-care[data-area]'), instance.exports)
  initMasonry($('[data-page=masonry]'), instance.exports)
  const book = initDispatch(instance.exports)
  initLanding(book)
  initRecords(instance.exports)
} catch (error) {
  console.error(error)
  $('#templates').textContent = 'Could not load the interactive examples. Reload the page to retry.'
}
