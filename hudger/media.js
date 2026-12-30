const initialized = new WeakSet()
export function initMedia(root) {
  for (const reveal of root.querySelectorAll('.h-reveal')) {
    if (initialized.has(reveal)) continue
    initialized.add(reveal)
    const input = reveal.querySelector('input')
    const paint = () => {
      reveal.style.setProperty('--split', input.value + '%')
      input.setAttribute('aria-valuetext', `${input.value}% ${reveal.querySelector('span').textContent}`)
    }
    input.addEventListener('input', paint)
    paint()
  }
  for (const dimmer of root.querySelectorAll('.h-dimmer')) {
    if (initialized.has(dimmer)) continue
    initialized.add(dimmer)
    const range = dimmer.querySelector('input')
    const update = () => {
      dimmer.querySelector('output').value = range.value + '%'
      range.setAttribute('aria-valuetext', range.value + '%')
    }
    range.addEventListener('input', update)
    dimmer.querySelectorAll('button').forEach((button, index) => {
      button.onclick = () => {
        range.value = index ? range.max : range.min
        range.dispatchEvent(new Event('input', { bubbles: true }))
        range.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })
    update()
  }
  for (const stepper of root.querySelectorAll('.h-stepper')) {
    if (initialized.has(stepper)) continue
    initialized.add(stepper)
    const input = stepper.querySelector('input')
    const [minus, plus] = stepper.querySelectorAll('button')
    const sync = () => {
      minus.disabled = input.valueAsNumber <= Number(input.min)
      plus.disabled = input.valueAsNumber >= Number(input.max)
    }
    const commit = (value) => {
      input.value = String(Math.max(Number(input.min), Math.min(Number(input.max), Math.round(value))))
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const adjust = (step) => {
      commit((Number.isNaN(input.valueAsNumber) ? Number(input.min) : input.valueAsNumber) + step)
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }
    minus.onclick = () => adjust(-1)
    plus.onclick = () => adjust(1)
    input.addEventListener('input', sync)
    input.addEventListener('change', () => {
      if (!input.validity.valid) commit(Number(input.value || input.min))
    })
    sync()
  }
}
