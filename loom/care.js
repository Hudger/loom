// Optional browser adapter for pure Blood markup. Blood Web pages don't load this file.
export function initCare(root, wasm) {
  const find = (selector) => root.querySelector(selector)
  const action = (key) => find(`[data-action="${key}"]`)
  const selected = (key) => action(key).getAttribute('aria-pressed') === 'true'
  const initial = {
    area: Number(root.dataset.area),
    weekly: selected('weekly'),
    edge: selected('edge'),
    beds: selected('beds'),
    review: false,
  }
  let state = { ...initial }
  const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`
  function paint() {
    const { area, weekly, edge, beds, review } = state
    const visits = Number(weekly ? root.dataset.weekly : root.dataset.alternate)
    const cycle = wasm.care(area, Number(weekly), Number(edge), Number(beds))
    const size = `${area},000 sq ft`
    find('.h-count output').value = size
    action('less').disabled = area <= Number(root.dataset.min)
    action('more').disabled = area >= Number(root.dataset.max)
    for (const [key, on] of Object.entries({ weekly, fortnight: !weekly, edge, beds })) {
      action(key).setAttribute('aria-pressed', String(on))
    }
    find('.h-care-total p').textContent = `${visits} visits at ${dollars(cycle / visits)} each`
    find('.h-care-total output').value = dollars(cycle)
    find('.h-care-review h3').textContent = size
    find('[data-summary=schedule]').textContent = weekly ? 'Weekly mowing' : 'Mowing every other week'
    find('[data-summary=edge]').hidden = !edge
    find('[data-summary=beds]').hidden = !beds
    find('[data-care-settings]').hidden = review
    find('.h-care-review').hidden = !review
    action('review').textContent = review ? 'Edit plan' : 'Review plan'
  }
  root.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-action]')
    if (!btn || btn.disabled) return
    switch (btn.dataset.action) {
      case 'less':
        state.area--
        break
      case 'more':
        state.area++
        break
      case 'weekly':
        state.weekly = true
        break
      case 'fortnight':
        state.weekly = false
        break
      case 'edge':
        state.edge = !state.edge
        break
      case 'beds':
        state.beds = !state.beds
        break
      case 'review':
        state.review = !state.review
        break
      case 'reset':
        state = { ...initial }
        break
      default:
        return
    }
    paint()
  })
  paint()
}
