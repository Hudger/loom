// One snapshot above the new, live page. Individual hover transitions
// must not repaint pieces of the old palette beneath the fading snapshot.
export function themeSwitcher(onChange) {
  const root = document.documentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let active
  let wanted = root.dataset.theme

  function apply() {
    if (root.dataset.theme === wanted) return
    root.dataset.theme = wanted
    onChange(wanted)
    for (const animation of document.getAnimations()) {
      if (/(?:color|shadow|fill|stroke)$/.test(animation.transitionProperty)) animation.finish()
    }
  }

  function direction(run) {
    const fade = run.fade
    if (!fade || fade.playState === 'finished') return
    const back = wanted !== root.dataset.theme
    if ((fade.playbackRate < 0) !== back) fade.reverse()
  }

  return () => {
    wanted = (active ? wanted : root.dataset.theme) === 'dark' ? 'light' : 'dark'
    if (active) {
      // Before capture, apply() will consume the latest intent. After
      // capture, run the same layer backwards rather than taking a new shot.
      direction(active)
      return
    }
    if (!document.startViewTransition || reduced.matches || document.hidden) {
      apply()
      return
    }
    root.setAttribute('data-theme-fade', '')
    const view = document.startViewTransition(apply)
    const run = active = { view }
    // Some embedded browsers suspend capture even in a visible tab.
    // Never hold the controls or the requested theme behind a stalled frame.
    const guard = setTimeout(() => {
      if (active === run) {
        view.skipTransition()
        apply()
      }
    }, 350)
    view.ready.then(() => {
      if (active !== run) return
      clearTimeout(guard)
      run.fade = document.getAnimations().find(a => a.animationName === 'h-palette-out')
      direction(run)
    }, () => { /* Skipped or unavailable: finished still commits the choice. */ })
    view.finished.finally(() => {
      if (active !== run) return
      clearTimeout(guard)
      active = null
      root.removeAttribute('data-theme-fade')
      apply()
    })
  }
}
