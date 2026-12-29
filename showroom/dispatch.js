import { toast } from './ui.js'

const clock = (n) => `${(8 + Math.floor(n / 2)) % 12 || 12}:${n % 2 ? '30' : '00'} ${n < 8 ? 'AM' : 'PM'}`
const dateLabel = (date) =>
  date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

export function initDispatch(wasm) {
  const root = document.querySelector('#schedule')
  const dialog = root.querySelector('dialog')
  const form = dialog.querySelector('form')
  const field = (name) => form.elements.namedItem(name)
  const alert = form.querySelector('[role=alert]')
  const lanes = [...root.querySelectorAll('.h-track')]
  const team = [...root.querySelectorAll('.h-member strong')].map((e) => e.textContent)
  const blank = root.querySelector('[data-blank]').content.firstElementChild
  const startDay = new Date()
  const days = new Map()
  const first = [...root.querySelectorAll('[data-initial] button')].map((tag) => ({
    tag,
    crew: +tag.dataset.crew,
    start: +tag.dataset.start,
    length: +tag.dataset.length,
    address: tag.dataset.address,
    service: tag.querySelector('strong').textContent,
    customer: tag.querySelector('span').textContent,
  }))
  days.set(0, first)
  let day = 0,
    editing,
    drag
  function date(offset) {
    const d = new Date(startDay)
    d.setDate(d.getDate() + offset)
    return d
  }
  const visits = (offset = day) => days.get(offset) || []
  const busy = (crew, except, offset = day) =>
    visits(offset).reduce(
      (occupied, v) =>
        v !== except && v.crew === crew ? occupied | wasm.slot_mask(v.start, v.length) : occupied,
      0,
    )
  function earliest(length, offset) {
    return team
      .map((_, crew) => ({ crew, start: wasm.next_slot(busy(crew, null, offset), length) }))
      .filter((slot) => slot.start < 20)
      .sort((a, b) => a.start - b.start)[0]
  }
  function render(moved) {
    root.querySelector('.dispatch-day strong').textContent = dateLabel(date(day))
    for (const lane of lanes) lane.replaceChildren()
    const jobs = visits()
    for (const v of jobs.toSorted((a, b) => a.start - b.start)) {
      const tag = v.tag
      const time = `${clock(v.start)} – ${clock(v.start + v.length)}`
      tag.querySelector('strong').textContent = v.service
      tag.querySelector('span').textContent = v.customer
      tag.querySelector('time').textContent = time
      tag.title = `${v.service} · ${time}\n${v.customer} · ${v.address}`
      tag.style.gridColumn = `${v.start + 1} / span ${v.length}`
      tag.classList.toggle('narrow', v.length < 4)
      tag.classList.toggle('settle', v === moved)
      lanes[v.crew].append(tag)
    }
    root.querySelector('[data-usage]').textContent =
      `${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'} · ${jobs.reduce((sum, v) => sum + v.length, 0) / 2} hours booked`
  }
  function change(before, after) {
    const offset = day
    const previous = visits()
    const next = previous.filter((v) => v !== before)
    if (after) next.push(after)
    days.set(offset, next)
    render(after)
    ;(after?.tag || root.querySelector('[data-action=job]')).focus({ preventScroll: true })
    toast(after ? `${after.service} · ${team[after.crew]} at ${clock(after.start)}` : 'Job removed', () => {
      if (days.get(offset) !== next) return
      days.set(offset, previous)
      day = offset
      render(before)
      toast('Schedule restored')
    })
  }
  team.forEach((name, i) => field('crew').add(new Option(name, i)))
  for (let i = 0; i < 20; i++) field('start').add(new Option(clock(i), i))
  for (let i = 2; i <= 16; i++) field('length').add(new Option(i === 2 ? '1 hour' : `${i / 2} hours`, i))
  function open(job) {
    editing = job
    const slot = job || earliest(4, day) || earliest(2, day)
    if (!slot) return toast('No hour left on this day. Try another date.')
    const values = job || { ...slot, length: wasm.can_place(busy(slot.crew), slot.start, 4) ? 4 : 2 }
    for (const name of ['service', 'customer', 'address']) field(name).setCustomValidity('')
    for (const key of ['service', 'customer', 'address', 'crew', 'start', 'length'])
      field(key).value = values[key] ?? ''
    form.querySelector('h2').textContent = job ? 'Edit job' : 'New job'
    form.querySelector('[data-action=remove]').hidden = !job
    alert.hidden = true
    dialog.showModal()
  }
  form.oninput = (event) => {
    alert.hidden = true
    event.target.setCustomValidity('')
  }
  form.onsubmit = (event) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(form))
    for (const key of ['service', 'customer', 'address']) {
      data[key] = data[key].trim()
      if (!data[key]) {
        field(key).setCustomValidity('Enter a value.')
        return form.reportValidity()
      }
    }
    const job = {
      ...data,
      crew: +data.crew,
      start: +data.start,
      length: +data.length,
      tag: editing?.tag || blank.cloneNode(true),
    }
    if (!wasm.can_place(busy(job.crew, editing), job.start, job.length)) {
      alert.textContent =
        job.start + job.length > 20
          ? 'Choose a time that ends by 6 PM.'
          : 'This crew already has a job at that time. Choose a different time or crew.'
      alert.hidden = false
      return
    }
    dialog.close()
    change(editing, job)
  }
  root.addEventListener('click', (e) => {
    const tag = e.target.closest('.h-job')
    if (tag) return open(visits().find((v) => v.tag === tag))
    switch (e.target.closest('button')?.dataset.action) {
      case 'job':
        return open()
      case 'earlier':
        day--
        break
      case 'later':
        day++
        break
      case 'today':
        day = 0
        break
      case 'cancel':
        return dialog.close()
      case 'remove':
        dialog.close()
        return change(editing, null)
      default:
        return
    }
    render()
  })
  root.ondragstart = (e) => {
    const job = visits().find((v) => v.tag === e.target)
    if (!job || root.clientWidth <= 765) return e.preventDefault()
    e.dataTransfer.setData('text/plain', job.service)
    e.dataTransfer.effectAllowed = 'move'
    drag = { job, grab: e.clientX - job.tag.getBoundingClientRect().left }
  }
  root.ondragend = () => {
    drag = null
    lanes.forEach((l) => l.classList.remove('over'))
  }
  lanes.forEach((lane, crew) => {
    lane.ondragover = (e) => {
      if (!drag) return
      e.preventDefault()
      lane.classList.add('over')
    }
    lane.ondragleave = (e) => {
      if (!lane.contains(e.relatedTarget)) lane.classList.remove('over')
    }
    lane.ondrop = (e) => {
      if (!drag) return
      e.preventDefault()
      const { job, grab } = drag
      const start = Math.max(
        0,
        Math.round(((e.clientX - lane.getBoundingClientRect().left - grab) * 20) / lane.clientWidth),
      )
      root.ondragend()
      if (!wasm.can_place(busy(crew, job), start, job.length))
        return toast('That slot won’t fit. Select the job to pick a time.')
      change(job, { ...job, crew, start })
    }
  })
  render()
  return ({ name, service, address }) => {
    for (let offset = 0; offset < 7; offset++) {
      const slot = earliest(2, offset)
      if (!slot) continue
      const job = { ...slot, customer: name, service, address, length: 2, tag: blank.cloneNode(true) }
      days.set(offset, [...visits(offset), job])
      day = offset
      render(job)
      return `${dateLabel(date(day))} at ${clock(job.start)} · ${team[job.crew]}`
    }
    return ''
  }
}
