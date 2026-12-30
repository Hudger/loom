import { initCare } from './care.js'

const root = document.querySelector('.h-care')
root.inert = true
try {
  const { instance } = await WebAssembly.instantiateStreaming(fetch(import.meta.resolve('./hudger.wasm')), {})
  instance.exports.__wasm_call_ctors?.()
  initCare(root, instance.exports)
} catch (error) {
  console.error(error)
  for (const button of root.querySelectorAll('button')) button.disabled = true
  const note = document.createElement('p')
  note.setAttribute('role', 'alert')
  note.textContent = 'Pricing unavailable. Reload to try again.'
  root.prepend(note)
} finally {
  root.inert = false
}
