import { copy } from './ui.js'

function initScenes(lab) {
  const scenes = [...lab.querySelectorAll('[data-effect]')]
  const mode = lab.querySelector('.h-seg')
  const status = lab.querySelector('[role=status]')
  const code = lab.querySelector('code')
  const prefersStatic = matchMedia('(prefers-reduced-motion: reduce)')
  const css = getComputedStyle(lab)
  const token = (key) => css.getPropertyValue(`--${key}`).trim()
  let active = scenes[0]

  // The actual kit owns the keyframes. Copy those rules with token fallbacks
  // so the snippet also works in a document that hasn't imported kit.css.
  const sheet = document.querySelector('link[href*="kit.css"]')?.sheet
  const frames = new Map()
  if (sheet?.href && new URL(sheet.href).origin === location.origin) {
    for (const rule of sheet.cssRules) {
      if (rule.type === CSSRule.KEYFRAMES_RULE) frames.set(rule.name, rule.cssText.trim())
    }
  }

  function show(scene, play) {
    active = scene
    const speed = mode.querySelector(':checked').value
    const off = prefersStatic.matches || speed === '2'
    const name = `h-${scene.dataset.effect}`
    const time = scene.dataset.duration
    const title = scene.querySelector('.motion-caption strong').textContent
    for (const button of scenes) {
      button.setAttribute('aria-pressed', String(button === scene))
      button.classList.remove('playing')
    }
    lab.dataset.static = String(off)
    lab.style.setProperty('--playback', speed === '1' ? '4' : '1')
    const note = prefersStatic.matches ? 'Device motion is reduced' : ['Normal speed', 'Quarter speed', 'Motion off'][speed]
    status.textContent = `${title} · ${note}`
    lab.querySelector('.motion-code h2').textContent = title
    lab.querySelector('.motion-code p').textContent = scene.dataset.note
    const duration = `var(--${time}, ${token(time)})`
    const easing = `var(--ease, ${token('ease')})`
    code.textContent = `${frames.get(name) ?? '/* Requires Hudger kit.css */'}
@media (prefers-reduced-motion: no-preference) {
  .play-${scene.dataset.effect} {
    animation: ${name} ${duration}
      ${easing};
  }
}`
    if (off || !play) return
    // Restart just the example. No timer, global animation or delayed action.
    void scene.offsetWidth
    scene.classList.add('playing')
  }

  for (const scene of scenes) {
    const { effect, duration } = scene.dataset
    scene.querySelector('.motion-caption small').textContent = token(duration)
    scene.style.setProperty('--scene-effect', `h-${effect}`)
    scene.style.setProperty('--scene-time', `var(--${duration})`)
    scene.onclick = () => show(scene, true)
    scene.nextElementSibling.onclick = () => {
      show(scene, false)
      copy(code.textContent)
    }
  }
  mode.addEventListener('change', () => show(active, true))
  prefersStatic.addEventListener('change', () => show(active, false))
  show(active, false)
}

function initTokens() {
  const swatches = document.querySelector('.role-swatches')
  const root = document.documentElement
  const css = getComputedStyle(root)
  // Use the same opaque tokens available to the Blood contrast checker.
  const roles = [...document.querySelector('.h-contrast select').options].map(({ value }) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.dataset.copy = `var(--${value})`
    btn.appendChild(document.createElement('i')).style.backgroundColor = btn.dataset.copy
    btn.appendChild(document.createElement('code')).textContent = `--${value}`
    const hex = btn.appendChild(document.createElement('small'))
    swatches.append(btn)
    return { value, hex }
  })
  function refresh() {
    for (const { value, hex } of roles) {
      hex.textContent = css.getPropertyValue(`--${value}`).trim().toUpperCase()
    }
  }
  new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-style'] })
  refresh()

  for (const btn of document.querySelectorAll('.scale-key')) {
    btn.querySelector('small').textContent = getComputedStyle(btn).getPropertyValue('--unit').trim()
  }
  for (const btn of document.querySelectorAll('[data-copy]')) btn.onclick = () => copy(btn.dataset.copy)
}

export function initMotion() {
  initScenes(document.querySelector('.motion-lab'))
  initTokens()
  document.querySelectorAll('[data-action=example]').forEach((btn) => {
    btn.onclick = () =>
      copy(
        `hudger.button("${btn.textContent}", "example", hudger.Button { glyph: "${btn.querySelector('svg').dataset.icon}" })`,
      )
  })
}
