import { initMedia } from './media.js'

const $ = (selector) => document.querySelector(selector)
initMedia(document)
const dimmer = $('.h-dimmer input')
dimmer.oninput = () => {
  $('.al-scene img + img').style.opacity = dimmer.valueAsNumber / 100
}
dimmer.oninput()
const plans = { path: [6, 2, 0], garden: [8, 4, 3], entire: [14, 8, 6] }
const form = $('.al-plan form')
const counts = [...form.querySelectorAll('.h-stepper input')]
const total = $('.al-total output')
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
function update() {
  const valid = counts.every((field) => field.validity.valid)
  const cost = counts.reduce(
    (sum, field) => sum + field.valueAsNumber * Number(field.closest('.al-line').dataset.rate),
    480,
  )
  total.value = valid ? money.format(cost) : 'Check counts'
  form.querySelector('[type=submit]').disabled = !valid
  for (const radio of form.elements.layout) {
    radio.checked = counts.every((field, index) => field.valueAsNumber === plans[radio.value][index])
  }
}
form.addEventListener('input', (e) => {
  if (e.target.name === 'layout') {
    const plan = plans[e.target.value]
    counts.forEach((field, index) => {
      field.value = plan[index]
    })
    counts.forEach((field) => field.dispatchEvent(new Event('input')))
  }
  update()
})
form.addEventListener('submit', (e) => {
  e.preventDefault()
  const details = counts.map(
    (field) =>
      `${field.getAttribute('aria-label')}: ${field.value} × $${field.closest('.al-line').dataset.rate}`,
  )
  const text = [
    'Afterlight • Lighting plan',
    ...details,
    'Setup: $480',
    `Installed estimate: ${total.value} before tax`,
    'Hudger Studio • Sample only',
  ].join('\n')
  const download = document.createElement('a')
  download.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  download.download = 'afterlight-plan.txt'
  download.click()
  setTimeout(() => URL.revokeObjectURL(download.href), 1000)
})
update()
