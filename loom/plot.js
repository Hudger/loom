function linkLegend(panel) {
  const center = panel.querySelector('.h-ins-donutcenter')
  const [amount, caption] = center.children
  const original = amount.textContent
  const rows = [...panel.querySelectorAll('li[data-slice]')]
  const pieces = panel.querySelectorAll('[data-slice]')
  let hovered
  let focused
  function paint() {
    const id = hovered ?? focused
    const row = rows[Number(id)]
    panel.classList.toggle('is-inspecting', !!row)
    for (const el of pieces) el.classList.toggle('is-current', el.dataset.slice === id)
    amount.textContent = row?.querySelector('.h-ins-share').textContent ?? original
    caption.textContent = row ? 'Share' : 'Total'
  }
  for (const part of pieces) {
    part.addEventListener('pointerenter', () => {
      hovered = part.dataset.slice
      paint()
    })
    part.addEventListener('pointerleave', () => {
      hovered = undefined
      paint()
    })
  }
  for (const row of rows) {
    row.tabIndex = 0
    row.addEventListener('focus', () => {
      focused = row.dataset.slice
      paint()
    })
    row.addEventListener('blur', () => {
      focused = undefined
      paint()
    })
  }
}

function linkRange(panel) {
  const select = panel.querySelector('select')
  const periods = [...panel.querySelectorAll(':scope > [data-period]')]
  select.addEventListener('change', () => {
    for (const period of periods) period.hidden = period.dataset.period !== select.value
  })
  select.hidden = false
  select.dispatchEvent(new Event('change'))
}

// Progressive enhancement. Leave the final value in the tree for screen
// readers, printing and reduced-motion users. Only the visual copy counts up.
function countUp(el, preference) {
  const text = el.textContent
  const parts = text.match(/^(\D*)(\d+(?:\.\d+)?)([^\d]*)$/)
  if (!parts || /\d,\d/.test(text)) return
  const [, prefix, number, suffix] = parts
  const places = number.split('.')[1]?.length ?? 0
  const copy = document.createElement('span')
  copy.className = 'h-counting'
  copy.setAttribute('aria-hidden', 'true')
  const duration = getComputedStyle(el).getPropertyValue('--reveal').trim()
  const ms = parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000)
  if (!(ms > 0) || !Number.isFinite(ms) || preference.matches) return
  const start = performance.now()
  function tick(now) {
    const t = preference.matches ? 1 : Math.min(1, Math.max(0, (now - start) / ms))
    if (t === 1) {
      copy.remove()
      el.classList.remove('is-counting')
      return
    }
    copy.textContent = prefix + (Number(number) * (1 - (1 - t) ** 3)).toFixed(places) + suffix
    requestAnimationFrame(tick)
  }
  el.classList.add('is-counting')
  el.append(copy)
  tick(start)
}

export function initPlots(root) {
  root.querySelectorAll('.h-ins-donutwrap').forEach(linkLegend)
  root.querySelectorAll('.h-periods').forEach(linkRange)
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  if (preference.matches) return
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      observer.unobserve(entry.target)
      countUp(entry.target, preference)
    }
  })
  root.querySelectorAll('.h-plot-number').forEach((el) => observer.observe(el))
}
