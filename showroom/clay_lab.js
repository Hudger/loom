// Preparing, editing and downloading a recipe are entirely local.
import { bindRecipe } from './recipe.js'
import { copy, toast } from './ui.js'
import { initClayJobs } from './clay_jobs.js'

const motions = ['float', 'sway', 'pop', 'none']
const KIND_BY_VALUE = {
  'icon-1': { kind: 'icon', count: 1 },
  'icon-4': { kind: 'icon', count: 4 },
  'icon-9': { kind: 'icon', count: 9 },
  'art-1': { kind: 'art', count: 1 },
}
const PRESETS = {
  crew: {
    value: 'icon-4',
    motion: 0,
    size: 512,
    background: 'transparent',
    subjects: [
      'A violet pickup truck carrying a potted plant in its bed',
      'A calendar page with a bold green check mark',
      'A folded map with a violet location pin',
      'A honey-yellow coin with a raised star',
    ],
  },
  nine: {
    value: 'icon-9',
    motion: 1,
    size: 512,
    background: 'transparent',
    subjects: [
      'A potted plant with three sage leaves and a honey-yellow bud',
      'A calendar page with a bold green check mark',
      'A violet pickup truck carrying a potted plant',
      'A honey-yellow coin with a raised star, backed by violet coins',
      'A folded sage map with a violet location pin',
      'A cream envelope sealed in violet with a honey-yellow dot',
      'A honey-yellow sun behind a cream cloud, with violet rain',
      'A violet tote holding a trowel and a small sage sprout',
      'A woven garden basket with a seedling and a hand fork',
    ],
  },
  garden: {
    value: 'art-1',
    motion: 0,
    size: 1024,
    background: 'transparent',
    subjects: [
      'A miniature garden landscape with raised beds, a curved stone path, small shrubs and a violet bench on a sculpted oval base',
    ],
  },
}

function syncSegmented(root, name, value) {
  for (const input of root.querySelectorAll(`input[name="${name}"]`)) {
    input.checked = input.value === value
    input.closest('label')?.classList.toggle('is-on', input.checked)
  }
}

export function initClayLab(root) {
  if (!root || root.dataset.clayInit) return
  root.dataset.clayInit = 'true'
  const $ = (s) => root.querySelector(s)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  const thumbs = [...root.querySelectorAll('[data-clay-piece]')]
  const hero = $('[data-clay-hero]')
  // The hidden workshop is lazy; opening it must immediately load the
  // selected artwork and the full strip, including offscreen choices.
  for (const img of root.querySelectorAll('img')) img.loading = 'eager'
  const stage = $('[data-clay-stage]')
  const nameEl = $('[data-clay-name]')
  const blurbEl = $('[data-clay-blurb]')
  const kindNote = $('[data-clay-kindnote]')
  const callEl = $('[data-clay-call]')
  const formatEl = $('[data-clay-format]')
  const motionNote = $('[data-clay-motion-note]')
  const download = $('[data-clay-download]')
  const downloadLabel = $('[data-clay-download-label]')
  let current = thumbs[0]
  let looping = false

  const callText = (piece, loop) =>
    `hudger.clay(.${piece.dataset.variant}, "${piece.dataset.name}",\n    size: ${piece.dataset.kind === 'art' ? 320 : 112}, animated: ${loop})`

  function applyFormat(loop, selectRadio = true) {
    looping = loop
    const ext = loop ? 'gif' : 'png'
    const file = `assets/clay/${current.dataset.slug}.${ext}`
    hero.src = file
    hero.alt = `${current.dataset.name} clay ${current.dataset.kind === 'art' ? 'illustration' : 'icon'}${loop ? ', animated loop' : ''}`
    formatEl.textContent = loop ? 'GIF loop' : 'PNG still'
    callEl.textContent = callText(current, loop)
    download.href = file
    download.download = `${current.dataset.slug}.${ext}`
    downloadLabel.textContent = loop ? 'Download GIF' : 'Download PNG'
    motionNote.hidden = !(loop && reduced.matches)
    if (selectRadio) syncSegmented(root, 'clay-format', loop ? 'loop' : 'still')
  }

  function select(piece) {
    current = piece
    for (const thumb of thumbs) thumb.setAttribute('aria-pressed', String(thumb === piece))
    nameEl.textContent = piece.dataset.name
    blurbEl.textContent = piece.dataset.blurb
    kindNote.hidden = piece.dataset.kind !== 'art'
    applyFormat(looping && !reduced.matches)
  }

  for (const thumb of thumbs) thumb.addEventListener('click', () => select(thumb))
  reduced.addEventListener('change', () => {
    if (reduced.matches && looping) applyFormat(false)
  })
  $('[data-clay-strip]').addEventListener('keydown', (event) => {
    const index = thumbs.indexOf(document.activeElement)
    if (index < 0) return
    let next = null
    if (event.key === 'ArrowRight') next = thumbs[(index + 1) % thumbs.length]
    else if (event.key === 'ArrowLeft') next = thumbs[(index - 1 + thumbs.length) % thumbs.length]
    else if (event.key === 'Home') next = thumbs[0]
    else if (event.key === 'End') next = thumbs[thumbs.length - 1]
    if (!next) return
    event.preventDefault()
    select(next)
    next.focus()
  })
  root.addEventListener('change', (event) => {
    const { name, value, checked } = event.target
    if (!checked || !name) return
    if (event.target.type === 'radio') syncSegmented(root, name, value)
    if (name === 'clay-format') applyFormat(value === 'loop', false)
    if (name === 'clay-surface') stage.dataset.surface = value
  })
  $('[data-clay-copy-call]').addEventListener('click', () => copy(callEl.textContent.trim()))

  const form = $('[data-clay-recipe]')
  const rows = [...form.querySelectorAll('[data-clay-row]')]
  const subjectInputs = rows.map((row) => row.querySelector('input'))
  const motion = form.querySelector('#clay-motion')
  const size = form.querySelector('#clay-size')
  const color = form.querySelector('#clay-bg-color')
  const hexEl = $('[data-clay-hex]')
  const errorEl = $('[data-clay-error]')
  const jsonEl = $('[data-clay-json]')
  const promptEl = $('[data-clay-prompt]')
  let valid = null
  let preview = null
  const exports = form.querySelectorAll('[data-clay-copy-json],[data-clay-copy-prompt],[data-clay-save-json]')
  for (const button of exports) button.disabled = true
  const isHiddenRow = (input) => Boolean(input.closest('[data-clay-row]')?.hidden)

  function kindState() {
    const checked = form.querySelector('input[name="clay-kind"]:checked')
    return KIND_BY_VALUE[checked?.value] ?? KIND_BY_VALUE['icon-1']
  }
  function syncSubjects() {
    const { count } = kindState()
    rows.forEach((row, i) => {
      const show = i < count
      row.hidden = !show
      const input = row.querySelector('input')
      input.disabled = !show
      input.required = show
      if (!show) input.removeAttribute('aria-invalid')
    })
  }
  function syncBackground() {
    const solid = form.querySelector('input[name="clay-bg"]:checked')?.value === 'color'
    color.disabled = !solid
    hexEl.textContent = color.value.toUpperCase()
  }
  function recipeData() {
    const { kind, count } = kindState()
    const solid = form.querySelector('input[name="clay-bg"]:checked')?.value === 'color'
    return {
      kind,
      subjects: subjectInputs
        .slice(0, count)
        .filter((input) => !isHiddenRow(input))
        .map((input) => input.value),
      size: Number(size.value),
      motion: motions[motion.selectedIndex] ?? motions[0],
      background: solid ? color.value.toLowerCase() : 'transparent',
    }
  }
  function markInvalid(data) {
    for (const input of subjectInputs) {
      if (isHiddenRow(input)) {
        input.removeAttribute('aria-invalid')
        continue
      }
      const value = input.value
      const bad = !value.trim() || value.length > 360 || /[\u0000-\u001f]/.test(value)
      if (bad) input.setAttribute('aria-invalid', 'true')
      else input.removeAttribute('aria-invalid')
    }
    const sizeBad = !Number.isInteger(data.size) || data.size < 64 || data.size > 2048
    if (sizeBad) size.setAttribute('aria-invalid', 'true')
    else size.removeAttribute('aria-invalid')
  }
  function render() {
    syncSubjects()
    syncBackground()
    if (!preview) return
    const data = recipeData()
    try {
      const { recipe, prompt } = preview(data)
      valid = { json: JSON.stringify(recipe, null, 2), prompt }
      jsonEl.textContent = valid.json
      promptEl.textContent = valid.prompt
      errorEl.hidden = true
      errorEl.textContent = ''
      markInvalid(data)
    } catch (error) {
      valid = null
      jsonEl.textContent = 'Finish the recipe above and its JSON appears here.'
      promptEl.textContent = 'The prompt appears here once the recipe is valid.'
      if (errorEl.textContent !== error.message) errorEl.textContent = error.message
      errorEl.hidden = false
      markInvalid(data)
    }
  }
  function focusInvalid() {
    const bad = form.querySelector('[aria-invalid="true"]') || size
    bad.focus()
    bad.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' })
  }

  form.addEventListener('submit', (event) => event.preventDefault())
  form.addEventListener('input', render)
  form.addEventListener('change', render)
  for (const button of form.querySelectorAll('[data-clay-preset]')) {
    button.addEventListener('click', () => {
      const preset = PRESETS[button.dataset.clayPreset]
      if (!preset) return
      syncSegmented(root, 'clay-kind', preset.value)
      syncSegmented(root, 'clay-bg', preset.background)
      subjectInputs.forEach((input, i) => {
        input.value = preset.subjects[i] ?? ''
      })
      motion.selectedIndex = preset.motion
      size.value = String(preset.size)
      render()
      toast('Preset loaded. Edit any subject before generating.')
    })
  }
  const copyWhenValid = (get) => () => {
    if (!valid) {
      render()
      toast('Fix the recipe first, then copy it again.')
      return focusInvalid()
    }
    copy(get())
  }
  $('[data-clay-copy-json]').addEventListener(
    'click',
    copyWhenValid(() => valid.json),
  )
  $('[data-clay-copy-prompt]').addEventListener(
    'click',
    copyWhenValid(() => valid.prompt),
  )
  $('[data-clay-save-json]').addEventListener('click', () => {
    if (!valid) {
      render()
      toast('Fix the recipe first, then save it again.')
      return focusInvalid()
    }
    const url = URL.createObjectURL(new Blob([valid.json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'clay-recipe.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Download requested: clay-recipe.json')
  })

  if (document.documentElement.dataset.theme === 'dark') {
    stage.dataset.surface = 'ink'
    syncSegmented(root, 'clay-surface', 'ink')
  }
  initClayJobs(root, () => {
    if (!preview) {
      toast('The recipe editor is still loading.')
      return
    }
    render()
    if (!valid) {
      focusInvalid()
      return
    }
    return JSON.parse(valid.json)
  })
  select(current)
  render()
  fetch(import.meta.resolve('./recipe.wasm'))
    .then((response) => {
      if (!response.ok) throw Error()
      return response.arrayBuffer()
    })
    .then((bytes) => WebAssembly.compile(bytes))
    .then((module) => {
      preview = bindRecipe(module)
      for (const button of exports) button.disabled = false
      render()
    })
    .catch(() => {
      errorEl.textContent = 'Could not load the Blood recipe editor. Reload to try again.'
      errorEl.hidden = false
    })
}
