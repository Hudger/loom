import { initBloom } from './bloom.js'
import { copy } from './ui.js'

initBloom(document)

document.addEventListener('click', (event) => {
  const trigger = event.target.closest("[data-action='bl-copy-addr']")
  if (!trigger) return
  const addr = document.querySelector('[data-bl-address]')
  const text = (addr?.innerText || '').replace(/\n+/g, ', ').trim()
  if (text) copy(text)
})
