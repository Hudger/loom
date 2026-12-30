// Hudger storm ops: drives the Frontline control room.
// Reads the server-rendered routes, pins and timeline, then keeps the
// map, list, detail panels, KPIs and incident cards in sync.
const TONES = { Cleared: 'green', Plowing: 'blue', 'En route': 'violet', Paused: 'amber', Blocked: 'red' }

function fmtTick(t) {
  const h = 4 + t
  if (h < 12) return h + ':00 AM'
  if (h === 12) return '12:00 PM'
  return h - 12 + ':00 PM'
}

function setBadge(el, label, tone) {
  if (!el) return
  el.className = 'h-badge h-' + tone
  el.replaceChildren()
  const dot = document.createElement('i')
  dot.setAttribute('aria-hidden', 'true')
  el.append(dot, label)
}

function statusFor(route, pct, tick) {
  if (pct >= 100) return 'Cleared'
  if (tick >= route.blockedFrom && tick < route.blockedUntil) return 'Blocked'
  if (pct <= 0) return 'En route'
  return 'Plowing'
}

export function initStorm(scope = document) {
  const root = scope.matches?.('[data-fl]') ? scope : scope.querySelector('[data-fl]')
  if (!root || root.dataset.flInit) return
  root.dataset.flInit = 'true'
  const total = Number(root.dataset.ticks || 9)
  const last = total - 1
  const slider = root.querySelector('[data-fl-tick]')
  const playBtn = root.querySelector('[data-fl-play]')
  const icPlay = root.querySelector('[data-fl-ic-play]')
  const icPause = root.querySelector('[data-fl-ic-pause]')
  const note = root.querySelector('[data-fl-note]')
  const clearNote = root.querySelector('[data-fl-clear]')
  const say = (message) => {
    if (note) note.textContent = message
  }
  const ids = new Set(
    [...root.querySelectorAll('[data-fl-route],[data-fl-shape]')].map(
      (el) => el.dataset.flRoute ?? el.dataset.flShape,
    ),
  )
  const routes = [...ids].map((id) => {
    const shape = root.querySelector(`[data-fl-shape="${CSS.escape(id)}"]`)
    const line = shape?.querySelector('.fl-done')
    const plow = shape?.querySelector('[data-fl-plow]')
    const button = root.querySelector(`[data-fl-route="${CSS.escape(id)}"]`)
    const panel = root.querySelector(`[data-fl-panel="${CSS.escape(id)}"]`)
    const data = (shape || button).dataset
    const code = data.code || id
    const name = data.name || id
    const prog = (data.prog || '').split(',').map(Number)
    const miles = Number(data.miles || 0)
    const blockedFrom = Number(data.blockedFrom)
    const blockedUntil = Number(data.blockedUntil)
    return { id, code, name, shape, prog, miles, line, plow, button, panel, blockedFrom, blockedUntil }
  })
  const crews = [...root.querySelectorAll('[data-fl-crew]')].map((chip) => {
    const id = chip.getAttribute('data-fl-crew')
    const panel = root.querySelector(`[data-fl-panel="${CSS.escape(id)}"]`)
    return { id, chip, panel }
  })
  const cards = [...root.querySelectorAll('[data-fl-card]')].map((card) => ({
    id: card.getAttribute('data-fl-card'),
    from: Number(card.getAttribute('data-from')),
    to: Number(card.getAttribute('data-to')),
    card,
    ack: card.querySelector('[data-fl-ack]'),
    state: card.querySelector('[data-fl-state]'),
  }))
  const pins = [...root.querySelectorAll('[data-fl-pin]')].map((pin) => ({
    id: pin.getAttribute('data-fl-pin'),
    from: Number(pin.getAttribute('data-from')),
    to: Number(pin.getAttribute('data-to')),
    label: pin.getAttribute('aria-label'),
    pin,
  }))
  let tick = slider?.valueAsNumber ?? Number(root.dataset.tick || 0)
  let timer = null
  const acked = new Set()
  const pctAt = (r, t) => {
    if (!r.prog.length) return 0
    const at = Math.min(Math.max(t, 0), r.prog.length - 1)
    const v = r.prog[at]
    return Number.isFinite(v) ? Math.min(Math.max(v, 0), 100) : 0
  }
  const setPlaying = (on) => {
    if (on && tick >= last) {
      tick = 0
      if (slider) slider.value = '0'
      update()
    }
    if (on) {
      if (timer) return
      timer = setInterval(() => {
        tick = Math.min(tick + 1, last)
        if (slider) slider.value = String(tick)
        update()
        if (tick >= last) setPlaying(false)
      }, 1400)
      playBtn?.setAttribute('aria-label', 'Pause shift hours')
    } else {
      clearInterval(timer)
      timer = null
      playBtn?.setAttribute('aria-label', 'Play shift hours')
    }
    if (icPlay) icPlay.hidden = on
    if (icPause) icPause.hidden = !on
    playBtn?.setAttribute('aria-pressed', String(on))
  }
  const openCards = (t) => cards.filter((c) => t >= c.from && t < c.to && !acked.has(c.id))
  function placePlow(r, frac) {
    if (!r.plow || !r.line) return
    try {
      const len = r.line.getTotalLength()
      const pt = r.line.getPointAtLength(len * frac)
      r.plow.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)})`)
    } catch {
      /* static fallback position stays */
    }
  }
  function update() {
    root.dataset.tick = String(tick)
    slider?.setAttribute('aria-valuetext', fmtTick(tick))
    let cleared = 0
    let miles = 0
    let cutting = 0
    let plowing = 0
    for (const r of routes) {
      const pct = pctAt(r, tick)
      cleared += Math.floor((pct * r.miles) / 100)
      miles += r.miles
      if (pct > 0 && pct < 100) cutting += 1
      if (r.line) r.line.setAttribute('stroke-dashoffset', String(100 - pct))
      placePlow(r, pct / 100)
      const status = statusFor(r, pct, tick)
      if (status === 'Plowing') plowing++
      r.shape?.classList.toggle('is-blocked', status === 'Blocked')
      const label = `${r.code} ${r.name}, ${status}, ${pct} percent cleared`
      r.shape?.setAttribute('aria-label', label)
      if (r.button) {
        r.button.setAttribute('aria-label', label)
        const bar = r.button.querySelector('[data-fl-bar]')
        if (bar) bar.style.width = pct + '%'
        const num = r.button.querySelector('[data-fl-pct]')
        if (num) num.textContent = pct + '%'
        setBadge(r.button.querySelector('.h-badge'), status, TONES[status] || 'neutral')
      }
      if (r.panel) {
        const bar = r.panel.querySelector('[data-fl-bar]')
        if (bar) bar.style.width = pct + '%'
        const num = r.panel.querySelector('[data-fl-pct]')
        if (num) num.textContent = pct + '%'
        const when = r.panel.querySelector('[data-fl-when]')
        if (when) when.textContent = fmtTick(tick)
        const art = r.panel.querySelector('.h-badge')
        setBadge(art, status, TONES[status] || 'neutral')
        r.panel.querySelector('.st-meter')?.setAttribute('aria-label', pct + ' percent cleared')
      }
    }
    const open = openCards(tick)
    const openWord = open.length === 1 ? 'incident' : 'incidents'
    const clearedLabel = (cleared / 10).toFixed(1) + ' of ' + (miles / 10).toFixed(1) + ' mi'
    for (const c of cards) {
      const isOpen = tick >= c.from && tick < c.to
      const isAcked = isOpen && acked.has(c.id)
      const isPast = tick >= c.to
      c.card.classList.toggle('is-open', isOpen && !isAcked)
      c.card.classList.toggle('is-next', !isOpen && !isPast)
      c.card.classList.toggle('is-past', isPast)
      c.card.classList.toggle('is-acked', isAcked)
      const state = isAcked ? 'Acknowledged' : isPast ? 'Cleared' : isOpen ? 'Open now' : 'Scheduled'
      setBadge(c.state, state, isAcked ? 'neutral' : isPast ? 'green' : isOpen ? 'red' : 'neutral')
      if (c.ack) {
        c.ack.disabled = isAcked || !isOpen
        const span = c.ack.querySelector('span')
        if (span)
          span.textContent = isAcked
            ? 'Acknowledged'
            : isPast
              ? 'Cleared'
              : isOpen
                ? 'Acknowledge'
                : 'Opens ' + fmtTick(c.from)
      }
    }
    const upcoming = cards.filter((c) => tick < c.from).length
    if (clearNote) clearNote.hidden = !(open.length === 0 && upcoming === 0)
    for (const p of pins) {
      const active = tick >= p.from && tick < p.to
      const acknowledged = active && acked.has(p.id)
      const isPast = tick >= p.to
      p.pin.classList.toggle('is-open', active && !acknowledged)
      p.pin.classList.toggle('is-next', tick < p.from)
      p.pin.classList.toggle('is-acked', acknowledged)
      p.pin.classList.toggle('is-past', isPast)
      p.pin.setAttribute('aria-label', acknowledged ? 'Acknowledged: ' + p.label : p.label)
      const symbol = p.pin.querySelector('.fl-bang')
      if (symbol) symbol.textContent = acknowledged ? '✓' : '!'
    }
    const kpi = (key) => root.querySelector(`[data-fl-kpi='${key}']`)
    const setKpi = (key, value, sub) => {
      const el = kpi(key)
      if (!el) return
      const v = el.querySelector('[data-fl-kpi-value]')
      if (v) v.textContent = value
      const s = el.querySelector('[data-fl-kpi-sub]')
      if (s) s.textContent = sub
    }
    setKpi('cleared', clearedLabel, 'as of ' + fmtTick(tick))
    setKpi('routes', cutting + ' of ' + routes.length, routes.length + ' routes staffed')
    setKpi('plows', String(plowing), plowing === 1 ? '1 plow cutting' : plowing + ' plows cutting')
    for (const el of root.querySelectorAll('[data-fl-active]')) el.textContent = cutting + ' in progress'
    for (const el of root.querySelectorAll('[data-fl-open]')) el.textContent = open.length + ' open'
    const majors = open.filter((c) => c.card.querySelector('.h-badge')?.textContent?.includes('Major')).length
    setKpi(
      'incidents',
      String(open.length),
      open.length ? majors + ' major · ' + (open.length - majors) + ' minor' : 'nothing waiting',
    )
    const status = root.querySelector('[data-fl-status]')
    if (status)
      status.textContent = `${fmtTick(tick)} · ${cutting} of ${routes.length} routes in progress · ${open.length} open ${openWord} · ${clearedLabel} cleared`
    for (const el of root.querySelectorAll('[data-fl-clock]')) el.textContent = fmtTick(tick)
    for (const el of root.querySelectorAll('[data-fl-when]')) el.textContent = fmtTick(tick)
  }
  function select(id) {
    let found = ''
    for (const r of routes) {
      const on = r.id === id
      r.shape?.setAttribute('aria-pressed', String(on))
      r.button?.setAttribute('aria-pressed', String(on))
      r.button?.classList.toggle('is-on', on)
      if (r.panel) r.panel.hidden = !on
      if (on) found = r.button?.getAttribute('aria-label') || r.id
    }
    for (const c of crews) {
      const on = c.id === id
      c.chip.setAttribute('aria-pressed', String(on))
      c.chip.classList.toggle('is-on', on)
      if (c.panel) c.panel.hidden = !on
      if (on) found = c.chip.getAttribute('aria-label') || c.id
    }
    if (found) say('Selected ' + found + '.')
  }
  const scroll = () => ({
    block: 'nearest',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
  function flashPin(id) {
    const p = pins.find((entry) => entry.id === id)
    if (!p) return
    p.pin.classList.remove('is-flash')
    void p.pin.getBoundingClientRect()
    p.pin.classList.add('is-flash')
    setTimeout(() => p.pin.classList.remove('is-flash'), 1300)
    p.pin.scrollIntoView(scroll())
  }
  playBtn?.addEventListener('click', () => setPlaying(!timer))
  slider?.addEventListener('input', () => {
    setPlaying(false)
    tick = slider.valueAsNumber || 0
    update()
  })
  root.addEventListener('click', (event) => {
    const routeBtn = event.target.closest('[data-fl-route]')
    if (routeBtn) {
      select(routeBtn.getAttribute('data-fl-route'))
      return
    }
    const crewBtn = event.target.closest('[data-fl-crew]')
    if (crewBtn) {
      select(crewBtn.getAttribute('data-fl-crew'))
      return
    }
    const shape = event.target.closest('[data-fl-shape]')
    if (shape) {
      select(shape.getAttribute('data-fl-shape'))
      return
    }
    const pin = event.target.closest('[data-fl-pin]')
    if (pin) {
      const card = cards.find((c) => c.id === pin.getAttribute('data-fl-pin'))?.card
      card?.scrollIntoView(scroll())
      card?.classList.remove('is-flash')
      void card?.offsetWidth
      card?.classList.add('is-flash')
      setTimeout(() => card?.classList.remove('is-flash'), 1300)
      const title = card?.querySelector('strong')?.textContent || 'incident'
      say('Map pin: ' + title + '. Card highlighted below.')
      return
    }
    const ackBtn = event.target.closest('[data-fl-ack]')
    if (ackBtn && !ackBtn.disabled) {
      const id = ackBtn.getAttribute('data-fl-ack')
      acked.add(id)
      update()
      say('Incident acknowledged by dispatch.')
      return
    }
    const locate = event.target.closest('[data-fl-locate]')
    if (locate) {
      flashPin(locate.getAttribute('data-fl-locate'))
      say('Incident pin highlighted on the map.')
      return
    }
    const go = event.target.closest('[data-fl-goto]')
    if (go) {
      const id = go.getAttribute('data-fl-goto')
      select(id)
      const button = routes.find((r) => r.id === id)?.button
      button?.focus({ preventScroll: true })
      button?.scrollIntoView(scroll())
    }
  })
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    const shape = event.target.closest?.('[data-fl-shape], [data-fl-pin]')
    if (!shape) return
    event.preventDefault()
    shape.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
  update()
  return { pause: () => setPlaying(false) }
}
