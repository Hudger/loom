import { initSelects } from './select.js'

// Progressive enhancement: all submitted values still come from native inputs.
export function initFields(root) {
  initSelects(root)
  function reconcile(input) {
    if (input.matches('.h-fieldkit-color')) input.nextElementSibling.value = input.value
    const pair = input.matches('[type=date],[type=time]') && input.closest('.h-fieldkit-pair')
    if (pair) {
      const [from, to] = pair.querySelectorAll('input')
      from.max = to.value
      to.min = from.value
    }
  }
  root.addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement) reconcile(e.target)
  })
  root.addEventListener('reset', (e) => {
    queueMicrotask(() => e.target.querySelectorAll('.h-fieldkit input').forEach(reconcile))
  })
}
