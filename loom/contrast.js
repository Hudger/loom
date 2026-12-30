// Base tokens are opaque sRGB. Read resolved variables on theme changes, not a second palette.
export function initContrast(container, wasm) {
  const [fg, bg] = container.querySelectorAll('select')
  const [fgCode, bgCode] = container.querySelectorAll('code')
  const sample = container.querySelector('.h-proof')
  const result = container.querySelector('output')
  const update = () => {
    const styles = getComputedStyle(container)
    const color = (field) => styles.getPropertyValue(`--${field.value}`).trim()
    // Resolve hex shorthand as well as #rrggbb.
    const resolve = (value) =>
      value.length === 4 ? '#' + [...value.slice(1)].map((c) => c + c).join('') : value
    const ink = resolve(color(fg)),
      paper = resolve(color(bg))
    fgCode.textContent = ink.toUpperCase()
    bgCode.textContent = paper.toUpperCase()
    if (![ink, paper].every((value) => /^#[\da-f]{6}$/i.test(value))) {
      sample.hidden = true
      result.textContent = 'Choose opaque hex color tokens to calculate contrast.'
      return
    }
    sample.style.color = ink
    sample.style.backgroundColor = paper
    sample.hidden = false
    const ratio = wasm.contrast(parseInt(ink.slice(1), 16), parseInt(paper.slice(1), 16))
    const score = document.createElement('strong')
    score.textContent = `${ratio.toFixed(2)} : 1`
    result.replaceChildren(score)
    for (const [name, limit] of [
      ['AA large', 3],
      ['AA text', 4.5],
      ['AAA text', 7],
    ]) {
      const badge = document.createElement('span')
      badge.dataset.pass = String(ratio >= limit)
      badge.textContent = `${name} · ${ratio >= limit ? 'Pass' : 'Fail'}`
      result.append(badge)
    }
  }
  container.addEventListener('change', update)
  container.querySelector('[data-action=swap-colors]').onclick = () => {
    const previous = fg.value
    fg.value = bg.value
    bg.value = previous
    update()
  }
  const theme = new MutationObserver(update)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-style'] })
  update()
  return () => theme.disconnect()
}
