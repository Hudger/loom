// The document owns the desktop preference. Narrow screens use the full
// navigation inside the host's drawer without overwriting that preference.
export function initSidebar(rail, { scope = document.documentElement, storageKey, island, sections = {} } = {}) {
  const narrow = matchMedia('(max-width: 980px)')
  const full = rail.querySelector('.h-sidebar-full')
  const icons = rail.querySelector('.h-sidebar-icons')
  const toggle = rail.querySelector('.h-sidebar-toggle')
  const hint = rail.querySelector('.h-sidebar-hint')
  const capable = typeof hint.showPopover === 'function'
  if (!capable) scope.removeAttribute('data-sidebar-compact')
  rail.toggleAttribute('data-sidebar-ready', capable)
  const links = [...rail.querySelectorAll('.h-sidebar-link')]
  const branches = [...full.querySelectorAll('.h-sidebar-branch')]
  const groups = [...icons.querySelectorAll('.h-sidebar-group')]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const compact = () => !narrow.matches && scope.hasAttribute('data-sidebar-compact')
  const controller = new AbortController()
  const flights = new Set()
  let motionSequence = 0
  const on = (el, type, handler) => el.addEventListener(type, handler, { signal: controller.signal })
  const paintKey = storageKey && `${storageKey}.ink`
  let pending = null
  if (storageKey) {
    if (island) bindPaint(island, `${storageKey}.island`, controller.signal, 'island')
    for (const [name, nav] of Object.entries(sections)) {
      const key = `${storageKey}.section.${name}`
      if (nav) bindPaint(nav, key, controller.signal, 'section')
      else {
        try { sessionStorage.removeItem(key) } catch { /* Storage is optional. */ }
      }
    }
  }

  // Only move paint. Blood (or the host router) supplies aria-current,
  // including when a destination was opened outside the navigation.
  function mark(branch, link) {
    const moving = branch.hasAttribute('data-marked') && !!link
    branch.toggleAttribute('data-moving', moving)
    branch.toggleAttribute('data-marked', !!link)
    if (link) branch.style.setProperty('--ink-row', link.style.getPropertyValue('--row'))
  }
  function restoreMarks() {
    pending = null
    for (const [index, branch] of branches.entries()) {
      const selected = branch.querySelector('a[aria-current]')
      const details = branch.closest('details')
      const summary = details.querySelector('summary')
      mark(branch, selected)
      if (selected && !details.open) summary.setAttribute('aria-current', 'location')
      else summary.removeAttribute('aria-current')
      if (selected && !(capable && groups[index].nextElementSibling.matches(':popover-open'))) groups[index].setAttribute('aria-current', 'location')
      else groups[index].removeAttribute('aria-current')
    }
  }
  for (const branch of branches) {
    branch.setAttribute('data-tracked', '')
    for (const [index, link] of [...branch.children].entries()) {
      link.style.setProperty('--row', index)
      on(link, 'pointerenter', () => branch.style.setProperty('--hover-row', index))
    }
  }
  // Wait until the host has handled the click. An intercepted, modified or
  // cancelled link must leave the server's actual location marked.
  on(window, 'click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey ||
        event.metaKey || event.shiftKey) return
    const link = event.target.closest?.('a')
    if (!link || !full.contains(link) || link.target || link.hasAttribute('download')) return
    const branch = link.closest('.h-sidebar-branch[data-marked]')
    if (!branch || link.origin !== location.origin) return
    const flight = { branch, link }
    pending = flight
    mark(branch, link)
    // A later window listener can still veto navigation. Check once the
    // entire dispatch is over, before the first changed frame is painted.
    requestAnimationFrame(() => {
      if (pending === flight && event.defaultPrevented) restoreMarks()
    })
  })
  on(window, 'pageshow', restoreMarks)
  if (window.navigation) on(window.navigation, 'navigateerror', restoreMarks)

  // A fast server navigation can replace the document before its first
  // animation frame. Carry only the unfinished paint position, never a URL,
  // label, ID or choice. The receiving link must already be current in HTML.
  on(window, 'pagehide', () => {
    if (!paintKey || !pending || reduced.matches || compact()) return
    const { branch, link } = pending
    pending = null
    const pitch = branch.children[1]?.offsetTop - branch.children[0].offsetTop
    const transform = getComputedStyle(branch, '::after').transform
    if (!pitch || transform === 'none') return
    const from = new DOMMatrixReadOnly(transform).m42 / pitch
    const to = Number(link.style.getPropertyValue('--row'))
    if (!Number.isFinite(from) || Math.abs(from - to) < .03) return
    const position = [Date.now(), branches.indexOf(branch), from, to]
    try { sessionStorage.setItem(paintKey, JSON.stringify(position)) } catch { /* Optional. */ }
  })
  function resumeInk() {
    if (!paintKey) return
    let position
    try {
      position = sessionStorage.getItem(paintKey)
      sessionStorage.removeItem(paintKey)
      if (!position || reduced.matches || compact()) return
      position = JSON.parse(position)
    } catch { return }
    if (!Array.isArray(position) || !position.every(Number.isFinite)) return
    const [stamp, group, from, to] = position
    const branch = branches[group]
    if (!branch || stamp > Date.now() || Date.now() - stamp > 1500 || from < 0 || from >= branch.children.length) return
    const link = branch.children[to]
    if (!link?.matches('a[aria-current]') || !branch.offsetHeight) return
    branch.removeAttribute('data-moving')
    branch.style.setProperty('--ink-row', from)
    // Resolve the inherited position for both the plate and its text clip
    // before transitioning them together to the server-rendered destination.
    getComputedStyle(branch, '::after').transform
    mark(branch, link)
  }

  function dismiss() {
    hint.hidden = true
    if (!capable) return
    for (const pop of rail.querySelectorAll(':popover-open')) pop.hidePopover()
  }

  function edges(nav) {
    nav.toggleAttribute('data-clipped-top', nav.scrollTop > 1)
    nav.toggleAttribute('data-clipped-bottom', nav.scrollHeight - nav.scrollTop > nav.clientHeight + 1)
  }
  function reveal(nav, row) {
    if (!row || !nav.clientHeight) return
    const box = row.getBoundingClientRect()
    const bounds = nav.getBoundingClientRect()
    const padding = Math.min(22, (bounds.height - box.height) / 2)
    if (box.top < bounds.top + padding) nav.scrollTop -= bounds.top - box.top + padding
    else if (box.bottom > bounds.bottom - padding) nav.scrollTop += box.bottom - bounds.bottom + padding
    edges(nav)
  }
  function revealCurrent() {
    const nav = compact() ? icons : full
    edges(nav)
    const selected = nav.querySelector('a[aria-current]')
    if (selected) reveal(nav, selected.closest('[popover]')?.previousElementSibling ||
      selected.closest('details:not([open])')?.querySelector('summary') || selected)
  }

  function sync() {
    const small = compact()
    full.inert = small
    icons.inert = !small
    toggle.setAttribute('aria-expanded', String(!small))
    toggle.setAttribute('aria-label', small ? 'Expand sidebar' : 'Collapse sidebar')
    restoreMarks()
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
    restoreMarks()
    revealCurrent()
  }

  const measure = new ResizeObserver(() => edges(compact() ? icons : full))
  measure.observe(rail.querySelector('.h-sidebar-pages'))
  for (const nav of [full, icons]) on(nav, 'scroll', () => edges(nav))
  for (const group of full.querySelectorAll('details')) {
    measure.observe(group)
    function showBranch() {
      if (!group.open || compact()) return
      const current = group.querySelector('a[aria-current]')
      if (current) reveal(full, current)
      else if (group.querySelector('summary') === document.activeElement) reveal(full, group.querySelector('a'))
    }
    on(group, 'toggle', () => {
      restoreMarks()
      showBranch()
    })
    on(group, 'transitionend', event => {
      if (event.pseudoElement === '::details-content') showBranch()
    })
  }

  // The HTML disclosures and native popovers have different focus behavior.
  // Carry their *actual* row positions across a fold, including a reversal
  // midway through a previous fold. Never clone a live link or focus target.
  function anchors(nav) {
    const origin = nav.getBoundingClientRect()
    return [...nav.querySelectorAll(':scope > :is(a, button, details)')].map(row => {
      const head = row.querySelector('summary') || row
      const rect = head.firstElementChild.getBoundingClientRect()
      return { row, x: rect.left - origin.left, y: rect.top - origin.top }
    })
  }
  function settle() {
    motionSequence++
    for (const flight of flights) flight.cancel()
    flights.clear()
    scope.removeAttribute('data-sidebar-motion')
  }
  function glide(from) {
    const small = compact()
    const to = anchors(small ? icons : full)
    const css = getComputedStyle(rail)
    const duration = parseFloat(css.getPropertyValue('--sidebar-travel'))
    if (!Number.isFinite(duration) || duration <= 0 || to.length !== from.length) return
    const move = (element, keyframes) => {
      const flight = element.animate(keyframes, { duration, easing: 'linear' })
      flights.add(flight)
      flight.finished.catch(() => {}).finally(() => flights.delete(flight))
    }
    for (const [i, { row, x, y }] of to.entries()) {
      const delta = `translate(${from[i].x - x}px, ${from[i].y - y}px)`
      move(row, [{ transform: delta }, { transform: 'translate(0px, 0px)' }])
      const branch = row.querySelector('.h-sidebar-branch')
      if (branch && row.open) move(branch, [{ clipPath: 'inset(0 0 100%)' }, { clipPath: 'inset(0 0 0%)' }])
    }
  }

  // Keep each flyout beside its trigger, including on a short viewport.
  for (const pop of icons.querySelectorAll('.h-sidebar-flyout')) {
    const button = pop.previousElementSibling
    on(pop, 'beforetoggle', event => {
      if (event.newState !== 'open') {
        if (pop.querySelector('a[aria-current]')) button.setAttribute('aria-current', 'location')
        return
      }
      button.removeAttribute('aria-current')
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
      const item = pop.querySelector('a[aria-current]') || pop.querySelector('a')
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
    function showHint(byKeyboard = false) {
      if (!compact() || icons.querySelector(':popover-open')) return
      hint.toggleAttribute('data-keyboard', byKeyboard)
      const { top, height } = el.getBoundingClientRect()
      hint.textContent = el.getAttribute('aria-label')
      hint.style.top = `${top + height / 2}px`
      hint.style.left = `${icons.getBoundingClientRect().right + 9}px`
      hint.hidden = false
    }
    on(el, 'pointerenter', e => { if (e.pointerType === 'mouse') showHint() })
    on(el, 'focus', () => { if (el.matches(':focus-visible')) showHint(true) })
    on(el, 'pointerleave', () => { hint.hidden = true })
    on(el, 'blur', () => { hint.hidden = true })
  }

  on(icons, 'scroll', dismiss)
  on(window, 'resize', dismiss)
  on(rail, 'keydown', e => { if (e.key === 'Escape') hint.hidden = true })
  on(toggle, 'click', () => {
    if (!capable || narrow.matches) return
    dismiss()
    const from = reduced.matches ? null : anchors(compact() ? icons : full)
    for (const flight of flights) flight.cancel()
    flights.clear()
    scope.setAttribute('data-sidebar-motion', '')
    const collapsed = scope.toggleAttribute('data-sidebar-compact')
    sync()
    if (from) glide(from)
    // Only user toggles animate. Do not inherit a transition when a
    // viewport resize changes the rail width or leaves the phone drawer.
    const seq = ++motionSequence
    const transitions = rail.getAnimations().filter(a => a.transitionProperty === 'width')
    Promise.allSettled([...transitions, ...flights].map(a => a.finished)).then(() => {
      if (motionSequence === seq) {
        scope.removeAttribute('data-sidebar-motion')
        revealCurrent()
      }
    })
    if (storageKey) {
      try { localStorage.setItem(storageKey, collapsed ? 'compact' : 'full') } catch { /* Optional. */ }
    }
  })
  on(narrow, 'change', () => {
    settle()
    dismiss()
    sync()
  })
  on(reduced, 'change', settle)
  if (storageKey && capable) {
    try { scope.toggleAttribute('data-sidebar-compact', localStorage.getItem(storageKey) === 'compact') } catch { /* Optional. */ }
  }
  sync()
  resumeInk()
  return {
    select, dismiss, revealCurrent,
    destroy() {
      pending = null
      settle()
      measure.disconnect()
      dismiss()
      controller.abort()
      scope.removeAttribute('data-sidebar-compact')
      rail.removeAttribute('data-sidebar-ready')
      full.inert = false
      icons.inert = true
      for (const el of rail.querySelectorAll('[aria-current="location"]')) el.removeAttribute('aria-current')
      for (const branch of branches) {
        branch.removeAttribute('data-marked')
        branch.removeAttribute('data-tracked')
        branch.removeAttribute('data-moving')
      }
    },
  }
}

// Return a paint offset, never a new selection. An interrupted or delayed
// handoff, or a different row after text reflow, should not move the plate.
export function islandOffset(saved, now, current, boxes) {
  if (!Array.isArray(saved) || saved.length !== 4 || !saved.every(Number.isSafeInteger)) return 0
  const [stamp, count, from, to] = saved
  const age = now - stamp
  if (age < 0 || age > 1500 || count !== boxes.length || to !== current || from === to) return 0
  const start = boxes[from], end = boxes[to]
  if (!start?.width || !end?.width || Math.abs(start.y - end.y) > 1) return 0
  return start.x - end.x
}

// An optional paint handoff between server-rendered pages. Do not intercept
// navigation or infer a destination: the new document owns aria-current.
function bindPaint(nav, key, signal, kind) {
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)')
  const section = kind === 'section'
  const tabs = [...nav.querySelectorAll(section ? ':scope > a' : '.h-island-tab')]
  const current = tabs.findIndex(tab => tab.hasAttribute('aria-current'))
  let pending
  let sizing
  function clear() {
    sizing?.disconnect()
    nav.removeAttribute(`data-${kind}-glide`)
    nav.style.removeProperty(`--${kind}-from`)
    if (section) nav.style.removeProperty('--section-scale')
  }
  window.addEventListener('click', event => {
    pending = null
    if (!motion.matches || current < 0 || !nav.offsetWidth || event.defaultPrevented ||
        event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const link = event.target.closest?.('a')
    const to = tabs.indexOf(link)
    if (to < 0 || to === current || link.origin !== location.origin || link.target ||
        link.hasAttribute('download') || link.href === location.href) return
    pending = { to, event, time: Date.now() }
  }, { signal })
  window.addEventListener('pagehide', () => {
    clear()
    const flight = pending
    pending = null
    if (!flight || flight.event.defaultPrevented || !motion.matches || Date.now() - flight.time > 5000) return
    try {
      sessionStorage.setItem(key, JSON.stringify([Date.now(), tabs.length, current, flight.to]))
    } catch { /* Storage is optional. */ }
  }, { signal })
  let saved
  try {
    saved = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    if (!saved || !motion.matches || current < 0 || !nav.offsetWidth) return
    saved = JSON.parse(saved)
  } catch { return }
  const boxes = tabs.map(tab => (section ? tab : tab.querySelector('.h-island-symbol'))?.getBoundingClientRect())
  const offset = islandOffset(saved, Date.now(), current, boxes)
  if (!offset) return
  nav.style.setProperty(`--${kind}-from`, `${offset}px`)
  if (section) nav.style.setProperty('--section-scale', String(boxes[saved[2]].width / boxes[current].width))
  nav.setAttribute(`data-${kind}-glide`, '')
  const effects = nav.getAnimations({ subtree: true }).filter(a => a.animationName === `h-${kind}-glide`)
  Promise.allSettled(effects.map(a => a.finished)).then(clear)
  // A mobile browser may send an initial resize before painting, even
  // when nothing moved. Cancel only if the navigation actually reflows.
  const { offsetWidth, offsetHeight } = nav
  sizing = new ResizeObserver(() => {
    if (nav.offsetWidth !== offsetWidth || nav.offsetHeight !== offsetHeight) clear()
  })
  sizing.observe(nav)
  signal.addEventListener('abort', clear, { once: true })
}
