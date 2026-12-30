import { copy } from './ui.js'

const effects = {
  Lift: '50% { transform: translateY(-12px) }',
  Slide: '0% { transform: translateX(-18px); opacity: 0 }',
  Settle: '0% { transform: rotate(-7deg) scale(.85) } 64% { transform: rotate(2deg) scale(1.03) }',
  Reveal: '0% { clip-path: inset(0 100% 0 0) } 100% { clip-path: inset(0) }',
  Pulse: '50% { transform: scale(1.16); opacity: .7 }',
  Draw: 'from { stroke-dasharray: 100; stroke-dashoffset: 100 } to { stroke-dasharray: 100; stroke-dashoffset: 0 }',
}

export function initMotion() {
  const sheet = document.head.appendChild(document.createElement('style'))
  const motions = document.querySelector('.motions')
  const snippet = document.querySelector('[data-page=motion] code')
  document.querySelectorAll('.motion-cell').forEach((btn) => {
    const name = btn.dataset.effect
    const id = `hudger-${name.toLowerCase()}`
    const frames = `@keyframes ${id} { ${effects[name]} }`
    const rule = `animation: ${id} 380ms var(--ease);`
    const target = name === 'Draw' ? ' path' : ''
    sheet.textContent += `${frames}\n[data-effect="${name}"].playing svg:first-child${target} { ${rule} }\n`
    btn.onclick = () => {
      motions.querySelector('.playing')?.classList.remove('playing')
      void btn.offsetWidth
      btn.classList.add('playing')
      snippet.textContent = `${frames}\n@media (prefers-reduced-motion: no-preference) {\n  .${id}${target} { ${rule} }\n}`
    }
  })
  const semantic = document.querySelector('.semantic')
  for (const key of [
    'ink',
    'muted',
    'bg',
    'surface',
    'soft',
    'line',
    'edge',
    'green',
    'blue',
    'amber',
    'red',
    'rose',
  ]) {
    const btn = document.createElement('button')
    btn.className = 'swatch'
    btn.dataset.copy = `var(--${key})`
    btn.innerHTML = `<span style="background:var(--${key})"></span><code>--${key}</code>`
    semantic.append(btn)
  }
  for (const span of document.querySelectorAll('.scales:not(.corners) span')) {
    span.style.paddingInline = `${span.textContent}px`
  }
  for (const btn of document.querySelectorAll('[data-copy]')) btn.onclick = () => copy(btn.dataset.copy)
  document.querySelectorAll('[data-action=example]').forEach((btn) => {
    btn.onclick = () =>
      copy(
        `hudger.button("${btn.textContent}", "example", hudger.Button { glyph: "${btn.querySelector('svg').dataset.icon}" })`,
      )
  })
}
