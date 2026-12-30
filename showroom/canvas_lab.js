// build.sh places the loom_canvas adapters and shared kit modules beside this file.
import { loadCanvas } from './canvas.js'
import { standalone } from './standalone.js'
import { copy, toast } from './ui.js'

async function get(path) {
  const response = await fetch(`assets/${path}`, { cache: 'no-cache' })
  if (!response.ok) throw Error(`Unable to load ${path}`)
  return response.text()
}

function catalog(root, defs) {
  root.replaceChildren()
  for (const spec of defs) {
    const dt = document.createElement('dt')
    dt.textContent = spec.name
    const dd = document.createElement('dd')
    const labels = spec.fields.map((field) => `${field.name}${field.required ? '' : '?'}: ${field.format}`)
    if (spec.container) labels.push('children: id[]')
    dd.textContent = labels.join(' · ') || 'No properties'
    root.append(dt, dd)
  }
}

export function initCanvasLab(root) {
  if (root.dataset.init) return
  root.dataset.init = 'true'
  const $ = (s) => root.querySelector(s)
  const input = $('#canvas-input')
  const status = $('#cv-state')
  const restore = $('[data-cv-restore]')
  const retry = $('[data-cv-retry]')
  const html = $('[data-cv-html]')
  const events = $('[data-cv-event]')
  const examples = [...root.querySelectorAll('[data-scene]')]
  const blank = events.textContent
  let engine, view, selected, snippets, lastHTML
  const drafts = new Map()
  const lastGood = new Map()
  const setStatus = (text, state = '') => {
    status.textContent = text
    status.dataset.state = state
  }
  const refresh = () => {
    const scene = input.value
    const result = view.update(scene)
    events.textContent = blank
    const valid = !result.error
    lastHTML = result.html
    html.disabled = !valid || exporting
    input.setAttribute('aria-invalid', String(!valid))
    restore.hidden = valid || !lastGood.has(selected)
    if (valid) {
      lastGood.set(selected, scene)
      const bytes = new TextEncoder().encode(scene).length
      setStatus(`Valid scene · ${bytes.toLocaleString('en-US')} bytes · Blood Wasm`, 'ok')
    } else {
      setStatus(`Preview paused. ${result.error}`, 'error')
    }
  }
  const choose = (name) => {
    if (!view) return
    if (selected) drafts.set(selected, input.value)
    for (const button of examples) button.setAttribute('aria-pressed', String(button.dataset.scene === name))
    selected = name
    // Start with the known-good example before displaying an incomplete draft.
    const draft = drafts.get(name)
    input.value = lastGood.get(name) ?? snippets.get(name)
    refresh()
    if (draft !== undefined && draft !== input.value) {
      input.value = draft
      refresh()
    }
    input.scrollTop = 0
  }
  async function start() {
    retry.hidden = true
    for (const button of examples) button.disabled = true
    setStatus('Loading the local Blood renderer…')
    try {
      const [loaded, registry, files] = await Promise.all([
        loadCanvas(import.meta.resolve('./canvas.wasm')),
        get('canvas-catalog.json'),
        Promise.all(
          examples.map(async ({ dataset: { scene } }) => [scene, await get(`scenes/${scene}.json`)]),
        ),
      ])
      snippets = new Map(files)
      catalog($('[data-cv-catalog]'), JSON.parse(registry))
      engine = loaded
      view = engine.mount($('[data-cv-root]'), (event) => {
        events.textContent = JSON.stringify(event, null, 2)
      })
      choose('week')
      for (const el of [...examples, input, $('[data-cv-copy]'), $('[data-cv-reset]')]) el.disabled = false
    } catch {
      view?.dispose()
      view = null
      setStatus('Could not load Canvas. Check the local assets and try again.', 'error')
      retry.hidden = false
    }
  }
  retry.addEventListener('click', start)
  input.addEventListener('input', refresh)
  for (const button of examples) button.addEventListener('click', () => choose(button.dataset.scene))
  $('[data-cv-reset]').addEventListener('click', () => {
    input.value = snippets.get(selected)
    refresh()
  })
  restore.addEventListener('click', () => {
    input.value = lastGood.get(selected)
    refresh()
    input.focus()
  })
  $('[data-cv-clear]').addEventListener('click', () => {
    events.textContent = blank
  })
  $('[data-cv-copy]').addEventListener('click', () => copy(input.value))
  $('[data-cv-narrow]').addEventListener('click', (e) => {
    const narrow = $('.cv-sheet').classList.toggle('narrow')
    e.currentTarget.setAttribute('aria-pressed', String(narrow))
  })
  let exporting = false
  html.title = 'Download a self-contained, static HTML snapshot'
  html.addEventListener('click', async () => {
    if (!lastHTML || exporting) return
    exporting = true
    html.disabled = true
    const name = selected
    try {
      const documentText = await standalone(
        engine,
        input.value,
        async (path) => {
          const file = await fetch(`assets/${path}`, { cache: 'no-cache' })
          if (!file.ok) throw Error('Could not load the export assets.')
          return new Uint8Array(await file.arrayBuffer())
        },
        document.documentElement.dataset.theme === 'dark',
      )
      const link = document.createElement('a')
      link.download = `${name}.html`
      link.href = URL.createObjectURL(new Blob([documentText], { type: 'text/html' }))
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      toast('Offline snapshot requested. Form edits are not included.')
    } catch (error) {
      toast(error.message)
    } finally {
      exporting = false
      html.disabled = !lastHTML
    }
  })
  start()
}
