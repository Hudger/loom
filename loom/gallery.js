import { toast, copy } from './ui.js'

let ready = false

// Interactive behavior for the controls catalog. Scoped to [data-ctl-*] hooks so
// dispatch, customers, estimates and landing demos stay untouched.
export function initGallery({ demo = false } = {}) {
  if (ready) return
  ready = true
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false

  // Segmented radios keep the pill highlight in sync (CSS :has covers modern CSS too).
  document.querySelectorAll('[data-ctl-seg]').forEach((seg) => {
    seg.addEventListener('change', (e) => {
      const picked = e.target.closest?.('[data-ctl-seg-input]')
      if (!picked || !seg.contains(picked)) return
      seg.querySelectorAll('.h-seg-opt').forEach((o) => o.classList.remove('is-on'))
      picked.closest('.h-seg-opt')?.classList.add('is-on')
    })
  })

  // Copy buttons: clipboard with toast, fallback handled inside ui.js.
  document.querySelectorAll('[data-ctl-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copy(btn.getAttribute('data-ctl-copy') ?? ''))
  })

  // Toast demo buttons, one with an Undo action.
  document.querySelectorAll('[data-ctl-toast]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const message = btn.getAttribute('data-ctl-toast') || 'Done'
      if (btn.hasAttribute('data-ctl-undo')) toast(message, () => toast('Undone'))
      else if (btn.hasAttribute('data-ctl-close')) {
        btn.closest('dialog')?.close()
        toast(message)
      } else toast(message)
    })
  })

  // Tabs: ARIA tablist with arrow-key travel.
  document.querySelectorAll('[data-ctl-tabs]').forEach((tabs) => {
    const list = tabs.querySelector('[role=tablist]')
    const tabEls = [...tabs.querySelectorAll('[role=tab]')]
    const panelFor = (tab) => tabs.querySelector('#' + CSS.escape(tab.getAttribute('aria-controls') ?? ''))
    const select = (tab, focus) => {
      tabEls.forEach((t) => {
        const on = t === tab
        t.classList.toggle('is-on', on)
        t.setAttribute('aria-selected', on ? 'true' : 'false')
        t.tabIndex = on ? 0 : -1
        const panel = panelFor(t)
        if (panel) {
          if (on) panel.removeAttribute('hidden')
          else panel.setAttribute('hidden', '')
        }
      })
      if (focus) tab.focus()
    }
    tabEls.forEach((t) => t.addEventListener('click', () => select(t, false)))
    list?.addEventListener('keydown', (e) => {
      const i = tabEls.indexOf(document.activeElement)
      if (i < 0) return
      let n = -1
      if (e.key === 'ArrowRight') n = (i + 1) % tabEls.length
      else if (e.key === 'ArrowLeft') n = (i - 1 + tabEls.length) % tabEls.length
      else if (e.key === 'Home') n = 0
      else if (e.key === 'End') n = tabEls.length - 1
      else return
      e.preventDefault()
      select(tabEls[n], true)
    })
  })

  // Pagination: swap the current page in place, never navigate.
  document.querySelectorAll('[data-ctl-pages]').forEach((nav) => {
    nav.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-ctl-page]')
      if (!btn || btn.disabled || !nav.contains(btn)) return
      const total = Number(nav.getAttribute('data-total') || '1')
      const p = Math.min(Math.max(Number(btn.getAttribute('data-ctl-page') || '1'), 1), total)
      nav.setAttribute('data-page', String(p))
      let number = Math.min(Math.max(1, p - 2), Math.max(1, total - 4))
      nav.querySelectorAll('[data-ctl-page]').forEach((b) => {
        const label = b.getAttribute('aria-label')
        if (label === 'Previous page') {
          b.disabled = p === 1
          b.setAttribute('data-ctl-page', String(Math.max(p - 1, 1)))
          return
        }
        if (label === 'Next page') {
          b.disabled = p === total
          b.setAttribute('data-ctl-page', String(Math.min(p + 1, total)))
          return
        }
        b.textContent = number
        b.dataset.ctlPage = number
        b.setAttribute('aria-label', 'Page ' + number)
        const on = number++ === p
        b.classList.toggle('is-on', on)
        if (on) b.setAttribute('aria-current', 'page')
        else b.removeAttribute('aria-current')
      })
      const status = nav.querySelector('.h-page-status')
      if (status) status.textContent = `Page ${p} of ${total}`
    })
  })

  // Sliders keep their output reading in sync.
  const syncRange = (input) => {
    const out = input.closest('.h-field')?.querySelector('[data-ctl-range-out]')
    if (!out) return
    const unit = input.getAttribute('data-unit')
    out.textContent = unit ? `${input.value} ${unit}` : input.value
  }
  document.querySelectorAll('[data-ctl-range]').forEach((input) => {
    syncRange(input)
    input.addEventListener('input', () => syncRange(input))
  })

  // File picker names the chosen file.
  document.querySelectorAll('[data-ctl-file]').forEach((input) => {
    const line = input.closest('.h-field')?.querySelector('[data-ctl-file-name]')
    input.addEventListener('change', () => {
      const f = input.files?.[0]
      if (line)
        line.textContent = f
          ? `${f.name} (${Math.max(Math.round(f.size / 1024), 1)} KB)`
          : 'No file chosen yet'
    })
  })

  // Progress demo: animate to full, then toast.
  document.querySelectorAll('[data-ctl-progress-start]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrap = document.querySelector(btn.getAttribute('data-ctl-progress-start') || '')
      const bar = wrap?.querySelector('[data-ctl-bar]')
      const out = wrap?.querySelector('[data-ctl-progress-out]')
      const max = Number(bar?.getAttribute('max') || '100')
      if (!bar) return
      btn.disabled = true
      if (reduce) {
        bar.value = max
        if (out) out.textContent = `${max} of ${max}`
        btn.disabled = false
        toast('Day plan synced')
        return
      }
      const t0 = performance.now()
      const dur = 1400
      const tick = (t) => {
        const k = Math.min((t - t0) / dur, 1)
        const v = Math.round(max * k)
        bar.value = v
        if (out) out.textContent = `${v} of ${max}`
        if (k < 1) requestAnimationFrame(tick)
        else {
          btn.disabled = false
          toast('Day plan synced')
        }
      }
      requestAnimationFrame(tick)
    })
  })

  // Validation demo: inline errors without leaving the page.
  document.querySelectorAll('[data-ctl-validate]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      let first = null
      form.querySelectorAll('[required]').forEach((el) => {
        const bad = !el.value.trim() || !el.validity.valid
        el.setAttribute('aria-invalid', bad ? 'true' : 'false')
        const err = el.id ? form.querySelector('#' + CSS.escape(el.id + '-error')) : null
        if (err) {
          if (bad) err.removeAttribute('hidden')
          else err.setAttribute('hidden', '')
        }
        if (bad && !first) first = el
      })
      if (first) {
        first.focus()
        toast('Check the highlighted fields')
      } else toast('Looks good. This sample did not send a request.')
    })
  })

  // Choice groups render a live plain-language summary.
  document.querySelectorAll('[data-ctl-choices]').forEach((box) => {
    const out = box.querySelector('[data-ctl-summary]')
    const update = () => {
      const picked = [...box.querySelectorAll('[data-ctl-check]:checked')].map((el) => {
        const label = el.id ? box.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null
        return (label?.textContent || el.value || el.id).trim()
      })
      if (out) out.textContent = picked.length ? picked.join(', ') : 'Nothing selected yet'
    }
    box.addEventListener('change', update)
    update()
  })

  // Dialogs and drawers: launcher opens, footer button and backdrop close.
  document.querySelectorAll('[data-ctl-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.getAttribute('data-ctl-open') || '')
      if (dlg?.showModal) dlg.showModal()
    })
  })
  document.addEventListener('click', (e) => {
    const closer = e.target.closest?.('[data-ctl-close]')
    if (closer) closer.closest('dialog')?.close()
  })
  document.querySelectorAll('dialog[id^="ctl-"]').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close()
    })
  })

  // Popover fallback for browsers without the API; native handles the rest.
  if (typeof HTMLElement !== 'undefined' && !('popover' in HTMLElement.prototype)) {
    document.querySelectorAll('[data-ctl-pop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pop = document.getElementById(btn.getAttribute('data-ctl-pop') || '')
        if (pop) pop.hidden = !pop.hidden
      })
    })
  }

  if (!demo) return
  // Show the actual emitted action on the standalone button specimens.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.sample button[data-action]')
    if (!btn || btn.type === 'submit') return
    toast('Action: ' + btn.dataset.action)
  })
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('[data-ctl-crumb] a')
    if (link) {
      e.preventDefault()
      toast(`Sample link ${link.getAttribute('href')} — stays in the demo`)
    }
  })
}
