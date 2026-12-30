// Same-origin client. Starting a run is a separate operation from checking
// it: reconnecting or refreshing can only ever send a status request.
const key = 'hudger.clay.job'
export function newJobId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

async function post(path, body, send) {
  const res = await send('/api/clay/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hudger-Clay': '1' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const fallback = res.status === 404 || res.status === 405
      ? 'Generation needs the private workshop. This preview still supports recipes and the library.'
      : 'The workshop is unavailable.'
    return { ok: false, status: res.status, error: { message: data?.message || fallback } }
  }
  if (data?.state === 'working' || data?.state === 'failed' ||
      (data?.state === 'ready' && [1, 4, 9].includes(data.count) && data.subjects?.length === data.count)) {
    return { ok: true, state: data }
  }
  throw Error('Unexpected workshop response')
}

export const startJob = (id, recipe, send = fetch) => post('start', { id, recipe }, send)
export const checkJob = (id, send = fetch) => post('status', { id }, send)

export function initClayJobs(root, readRecipe) {
  const $ = name => root.querySelector(`[data-clay-${name}]`)
  const generate = $('generate')
  const check = $('recheck')
  const status = $('status')
  const result = $('result')
  const list = $('results')
  const play = $('play')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let id
  let timer
  let generation = 0
  let deadline

  function playLoops(playing) {
    play.setAttribute('aria-pressed', String(playing))
    play.textContent = playing ? 'Show stills' : 'Play loops'
    for (const img of list.querySelectorAll('img')) {
      img.src = playing ? img.dataset.gif : img.dataset.png
    }
  }
  play.addEventListener('click', () => playLoops(play.getAttribute('aria-pressed') !== 'true'))
  reduced.addEventListener('change', () => { if (reduced.matches) playLoops(false) })

  function showFiles(state, scroll) {
    const base = `/api/clay/file/${id}/`
    $('source-link').href = base + 'source.png'
    result.hidden = false
    list.replaceChildren()
    play.hidden = !state.loop
    $('result-title').textContent = state.source ? 'Original image' : 'Your art'
    $('result-meta').textContent = state.source ? 'Only the source is available.' :
      `${state.count === 1 ? '1 piece' : `${state.count} pieces`} · ${state.size} × ${state.size} px · ${state.loop ? 'PNG and GIF' : 'PNG'}`
    for (const [index, subject] of (state.subjects || []).entries()) {
      const num = String(index + 1).padStart(2, '0')
      const item = document.createElement('li')
      item.className = 'clay-result-item'
      const figure = document.createElement('figure')
      const img = document.createElement('img')
      img.alt = subject
      img.dataset.png = base + num + '.png'
      img.dataset.gif = base + num + '.gif'
      img.width = img.height = state.size
      const caption = document.createElement('figcaption')
      for (const ext of (state.loop ? ['png', 'gif'] : ['png'])) {
        const link = document.createElement('a')
        link.className = 'h-btn h-outline h-sm'
        link.href = img.dataset[ext]
        link.download = `clay-${num}.${ext}`
        link.textContent = ext.toUpperCase()
        link.setAttribute('aria-label', `Download ${num} ${link.textContent}`)
        caption.append(link)
      }
      figure.append(img, caption)
      item.append(figure)
      list.append(item)
    }
    playLoops(false)
    if (scroll && root.getClientRects().length) {
      result.scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' })
    }
  }

  function message(text) {
    status.hidden = false
    status.textContent = text
  }

  function finish(text, recheck = false) {
    generate.disabled = false
    generate.removeAttribute('aria-busy')
    check.hidden = !recheck
    message(text)
  }

  // One in-flight request at a time. A manual status check invalidates
  // any older read, not the job it was reading.
  async function request(seq, scroll, recipe) {
    if (seq !== generation) return
    if (Date.now() >= deadline) {
      finish('Still waiting. Check the run before generating again.', true)
      return
    }
    let response
    try {
      response = await (recipe ? startJob(id, recipe) : checkJob(id))
    } catch {
      response = null
    }
    if (seq !== generation) return
    if (!response || response.status >= 500) {
      message('Connection interrupted. Checking the same run without resubmitting.')
      check.hidden = false
    } else if (!response.ok) {
      finish(response.error.message, !recipe)
      if (recipe) {
        try { sessionStorage.removeItem(key) } catch { /* Storage is optional. */ }
      }
      return
    } else {
      const state = response.state
      if (state.state !== 'working') {
        finish(state.state === 'ready' ? 'Your art is ready.' : state.message, state.source === true)
        if (state.state === 'ready' || state.source) showFiles(state, scroll)
        return
      }
      message('Making your art. You can edit the next recipe while you wait.')
    }
    timer = setTimeout(() => request(seq, scroll), 2500)
  }

  function begin(scroll, recipe) {
    clearTimeout(timer)
    generate.disabled = true
    generate.setAttribute('aria-busy', 'true')
    check.hidden = true
    result.hidden = true
    deadline = Date.now() + 12 * 60 * 1000
    message(recipe ? 'Sending your recipe…' : 'Checking your last run…')
    request(++generation, scroll, recipe)
  }

  generate.addEventListener('click', () => {
    if (generate.disabled) return
    const recipe = readRecipe()
    if (!recipe) return
    id = newJobId()
    try { sessionStorage.setItem(key, id) } catch { /* Still works in this view. */ }
    begin(true, recipe)
  })
  check.addEventListener('click', () => begin(true))
  try { id = sessionStorage.getItem(key) } catch { /* No stored run. */ }
  if (/^[a-f0-9]{32}$/.test(id)) begin(false)
}
