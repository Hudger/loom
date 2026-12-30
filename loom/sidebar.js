// The document owns the desktop preference. Narrow screens use the full
// navigation inside the host's drawer without overwriting that preference.
export function initSidebar(rail, { scope = document.documentElement, storageKey } = {}) {
  const narrow = matchMedia('(max-width: 980px)')
  const full = rail.querySelector('.h-sidebar-full')
  const icons = rail.querySelector('.h-sidebar-icons')
  const toggle = rail.querySelector('.h-sidebar-toggle')
  const hint = rail.querySelector('.h-sidebar-hint')
  const capable = typeof hint.showPopover === 'function'
  if (!capable) {
    scope.removeAttribute('data-sidebar-compact')
    rail.querySelector('.h-sidebar-foot').hidden = true
    hint.hidden = true
  }
  const links = [...rail.querySelectorAll('.h-sidebar-link')]
  const compact = () => !narrow.matches && scope.hasAttribute('data-sidebar-compact')
  const controller = new AbortController()
  let motionSequence = 0
  const on = (el, type, handler) => el.addEventListener(type, handler, { signal: controller.signal })

  function dismiss() {
    hint.hidden = true
    if (!capable) return
    for (const pop of rail.querySelectorAll(':popover-open')) pop.hidePopover()
  }

  function revealCurrent() {
    const nav = compact() ? icons : full
    const selected = nav.querySelector('[aria-current]')
    if (!selected || !nav.clientHeight) return
    const row = selected.closest('[popover]')?.previousElementSibling || selected
    const box = row.getBoundingClientRect()
    const bounds = nav.getBoundingClientRect()
    if (box.top < bounds.top) nav.scrollTop -= bounds.top - box.top + 6
    if (box.bottom > bounds.bottom) nav.scrollTop += box.bottom - bounds.bottom + 6
  }

  function sync() {
    const small = compact()
    toggle.setAttribute('aria-expanded', String(!small))
    toggle.setAttribute('aria-label', small ? 'Expand sidebar' : 'Collapse sidebar')
    revealCurrent()
  }

  function select(href) {
    dismiss()
    for (const a of links) {
      if (a.getAttribute('href') === href) {
        a.setAttribute('aria-current', 'page')
        const section = a.closest('details')
        if (section) section.open = true
      } else a.removeAttribute('aria-current')
    }
    revealCurrent()
  }

  // Keep each flyout beside its trigger, including on a short viewport.
  for (const pop of icons.querySelectorAll('.h-sidebar-flyout')) {
    const button = pop.previousElementSibling
    on(pop, 'beforetoggle', event => {
      if (event.newState !== 'open') return
      hint.hidden = true
      const { top, bottom } = button.getBoundingClientRect()
      const below = top + bottom < innerHeight
      pop.style.left = `${icons.getBoundingClientRect().right + 9}px`
      pop.style.top = below ? `${top}px` : 'auto'
      pop.style.bottom = below ? 'auto' : `${innerHeight - bottom}px`
      pop.style.maxHeight = `${(below ? innerHeight - top : bottom) - 12}px`
    })
    on(pop, 'click', event => {
      if (event.target.closest('a')) pop.hidePopover()
    })
    on(button, 'keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowDown') return
      event.preventDefault()
      if (!pop.matches(':popover-open')) button.click()
      const item = pop.querySelector('[aria-current]') || pop.querySelector('a')
      item?.focus()
    })
    on(pop, 'keydown', event => {
      const items = [...pop.querySelectorAll('a')]
      const index = items.indexOf(event.target)
      if (event.key === 'ArrowLeft') {
        pop.hidePopover()
        button.focus()
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus()
      }
    })
  }

  for (const el of [...icons.children, toggle]) {
    if (!el.matches('button, a')) continue
    function showHint() {
      if (!compact() || icons.querySelector(':popover-open')) return
      const { top, height } = el.getBoundingClientRect()
      hint.textContent = el.getAttribute('aria-label')
      hint.style.top = `${top + height / 2}px`
      hint.style.left = `${icons.getBoundingClientRect().right + 9}px`
      hint.hidden = false
    }
    on(el, 'pointerenter', e => { if (e.pointerType === 'mouse') showHint() })
    on(el, 'focus', () => { if (el.matches(':focus-visible')) showHint() })
    on(el, 'pointerleave', () => { hint.hidden = true })
    on(el, 'blur', () => { hint.hidden = true })
  }

  on(icons, 'scroll', dismiss)
  on(window, 'resize', dismiss)
  on(rail, 'keydown', e => { if (e.key === 'Escape') hint.hidden = true })
  on(toggle, 'click', () => {
    dismiss()
    scope.setAttribute('data-sidebar-motion', '')
    const collapsed = scope.toggleAttribute('data-sidebar-compact')
    sync()
    // Only user toggles animate. Do not inherit a transition when a
    // viewport resize changes the rail width or leaves the phone drawer.
    const seq = ++motionSequence
    const transitions = rail.getAnimations({ subtree: true })
      .filter(a => ['width', 'opacity', 'visibility'].includes(a.transitionProperty))
    Promise.allSettled(transitions.map(a => a.finished)).then(() => {
      if (motionSequence === seq) scope.removeAttribute('data-sidebar-motion')
    })
    if (storageKey) {
      try { localStorage.setItem(storageKey, collapsed ? 'compact' : 'full') } catch { /* Optional. */ }
    }
  })
  on(narrow, 'change', () => {
    scope.removeAttribute('data-sidebar-motion')
    dismiss()
    sync()
  })
  if (storageKey && capable) {
    try { scope.toggleAttribute('data-sidebar-compact', localStorage.getItem(storageKey) === 'compact') } catch { /* Optional. */ }
  }
  sync()
  return {
    select, dismiss, revealCurrent,
    destroy() {
      motionSequence++
      scope.removeAttribute('data-sidebar-motion')
      dismiss()
      controller.abort()
    },
  }
}
