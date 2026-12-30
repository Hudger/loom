import { initMedia } from './media.js'
import { copy } from './ui.js'
import { initMasonry, formatTons, formatMoney } from './masonry.js'

const form = document.getElementById('ds-form')
const root = document.querySelector('.ds-bench')
const status = document.getElementById('ds-status')
const lengthInput = document.getElementById('ds-length')
const heightInput = document.getElementById('ds-height')

function cutSheet({ spec, totals: t }) {
  const build = spec.faces === 1 ? 'Single-face veneer' : 'Freestanding, two faces'
  return [
    'DRYSTACK · CUT SHEET DS-2481 (sample, not a structural specification)',
    `Wall: ${spec.lengthFt} ft long × ${spec.heightFt} ft high, ${build}`,
    `Stone: ${spec.stone.name} · ${spec.stone.coverage} sq ft/ton at ${formatMoney(spec.stone.priceCents)}/ton`,
    `Face area: ${t.face} sq ft`,
    `Courses: ${t.courses} lifts near 7 in`,
    `Stone: ${formatTons(t.tons)} · ${t.pallets} pallets at 1.5 t, waste ${spec.wastePct}%`,
    `Stone cost: ${formatMoney(t.materials)}`,
    `Capstones: ${formatMoney(t.capCents)}`,
    `Setting labor: ${formatMoney(t.labor)}`,
    `Installed estimate: ${formatMoney(t.installed)}`,
    'Assumptions: whole feet; freestanding doubles the stone; caps $14 / lin ft.',
    'Garden walls only. Hudger Stone Office · Sample only.',
  ].join('\n')
}

function start(wasm) {
  initMedia(root)
  const { quote, paint } = initMasonry(root, wasm)
  function refresh(message) {
    for (const input of [lengthInput, heightInput]) input.dispatchEvent(new Event('input'))
    paint()
    status.textContent = message
  }
  for (const chip of document.querySelectorAll('.ds-chip')) {
    chip.onclick = () => {
      lengthInput.value = chip.dataset.length
      heightInput.value = chip.dataset.height
      form.elements.faces.value = chip.dataset.faces
      refresh(`Preset applied: ${chip.textContent.trim()}.`)
      lengthInput.focus({ preventScroll: true })
    }
  }
  document.getElementById('ds-download').onclick = () => {
    const current = quote()
    if (!current) return
    const download = document.createElement('a')
    download.href = URL.createObjectURL(new Blob([cutSheet(current)], { type: 'text/plain;charset=utf-8' }))
    download.download = 'drystack-cut-sheet.txt'
    download.click()
    setTimeout(() => URL.revokeObjectURL(download.href), 1000)
    status.textContent = 'Cut sheet prepared.'
  }
  document.getElementById('ds-copy').onclick = () => {
    const current = quote()
    if (current) copy(cutSheet(current))
  }
  document.getElementById('ds-reset').onclick = () => {
    form.reset()
    refresh('Back to the 24 by 3 terrace wall.')
  }
}

form.onsubmit = (event) => event.preventDefault()
root.inert = true
try {
  const { instance } = await WebAssembly.instantiateStreaming(fetch('assets/hudger.wasm'), {})
  instance.exports.__wasm_call_ctors?.()
  start(instance.exports)
} catch (error) {
  console.error(error)
  status.textContent = 'Pricing unavailable. Reload to try again.'
  for (const control of root.querySelectorAll('input,button')) control.disabled = true
} finally {
  root.inert = false
}
