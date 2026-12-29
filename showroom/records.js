import { toast, copy } from './ui.js'

// Customers + Estimates interactivity. Called once after DOM ready with the
// Blood Wasm exports: wasm.total(subtotalCents, discountPercent,
// taxBasisPoints) -> final cents, with both rounding steps owned by Blood.

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  )
const escAttr = (s) => esc(s).replace(/\n/g, ' ')
const usd = (cents) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
const moneyHTML = (cents) => `<span class="h-money">${usd(cents)}</span>`

const toneFor = (status) =>
  ({
    Active: 'green',
    Approved: 'green',
    Scheduled: 'blue',
    Sent: 'blue',
    Lead: 'violet',
    'New lead': 'violet',
    'Estimate pending': 'amber',
    'On hold': 'amber',
    'Past due': 'red',
  })[status] ?? 'neutral'
const badgeHTML = (status) => `<span class="h-badge h-${toneFor(status)}"><i></i>${esc(status)}</span>`

const clampInt = (raw, lo, hi, fb = 0) => {
  const n = Math.floor(Number(raw))
  if (!Number.isFinite(n)) return fb
  return Math.min(hi, Math.max(lo, n))
}

// Reuse the actual Blood-rendered SVGs when creating rows in the browser.
const icon = (name) => document.querySelector(`svg[data-icon="${name}"]`).outerHTML

const DRAFT_KEY = 'hudger.records.estimate'

function customerFromRow(tr) {
  const d = tr.dataset
  return {
    id: d.customer,
    name: d.name || '',
    place: d.place || '',
    contact: d.contact || '',
    phone: d.phone || '',
    phoneHref: d.phoneHref || '',
    email: d.email || '',
    address: d.address || '',
    status: d.status || 'New lead',
    balance: clampInt(d.balance, -2000000000, 2000000000),
    initials: d.initials || '',
    photo: d.photo || '',
  }
}

function rowHTML(c) {
  const photo = c.photo ? `<img src="assets/${escAttr(c.photo)}" alt="">` : esc(c.initials)
  return `<tr data-customer="${escAttr(c.id)}" data-name="${escAttr(c.name)}" data-place="${escAttr(c.place)}" data-contact="${escAttr(c.contact)}" data-phone="${escAttr(c.phone)}" data-phone-href="${escAttr(c.phoneHref)}" data-email="${escAttr(c.email)}" data-address="${escAttr(c.address)}" data-status="${escAttr(c.status)}" data-balance="${c.balance}" data-initials="${escAttr(c.initials)}" data-photo="${escAttr(c.photo)}">
      <td><span class="rec-who"><span class="h-avatar h-violet" aria-hidden="true">${photo}</span><span class="rec-who-text"><strong>${esc(c.name)}</strong><small>${esc(c.place)}</small></span></span></td>
      <td class="rec-hide-sm">${esc(c.contact)}</td>
      <td>${badgeHTML(c.status)}</td>
      <td class="rec-num">${moneyHTML(c.balance)}</td>
      <td class="rec-act"><button type="button" class="h-btn h-square h-ghost" aria-label="Show details" title="Show details" data-action="record-details">${icon('chevron-right')}</button></td>
    </tr>`
}

function detailHTML(c) {
  return `<div class="rec-detail" data-detail="${escAttr(c.id)}">
      <div class="rec-detail-head">
        <span class="h-avatar h-violet" aria-hidden="true">${c.photo ? `<img src="assets/${escAttr(c.photo)}" alt="">` : esc(c.initials)}</span>
        <div class="rec-who-text"><strong>${esc(c.name)}</strong><small>${esc(c.place)}</small></div>
        ${badgeHTML(c.status)}
      </div>
      <dl class="rec-facts">
        <div><dt>Phone</dt><dd><a href="tel:${escAttr(c.phoneHref)}">${esc(c.phone)}</a></dd></div>
        <div><dt>Email</dt><dd><a href="mailto:${escAttr(c.email)}">${esc(c.email)}</a></dd></div>
        <div><dt>Service address</dt><dd>${esc(c.address)}</dd></div>
        <div><dt>Open balance</dt><dd>${moneyHTML(c.balance)}</dd></div>
      </dl>
      <div class="rec-actions">
        <button type="button" class="h-btn h-primary" data-action="record-new-estimate">${icon('plus')}New estimate</button>
        <button type="button" class="h-btn h-ghost h-sm" data-action="record-copy-email">${icon('copy')}Copy email</button>
      </div>
    </div>`
}

function initialsFor(name) {
  const parts = name.split(/\s+/).filter(Boolean).slice(0, 2)
  return (
    parts
      .map((p) => [...p][0] ?? '')
      .join('')
      .toUpperCase() || '?'
  )
}

function initCustomers(root, gotoEstimate) {
  if (!root) return
  const tbody = root.querySelector('tbody[data-rows]')
  const side = root.querySelector('[data-side]')
  const count = root.querySelector('[data-count]')
  const empty = root.querySelector('[data-empty]')
  const search = root.querySelector('[data-filter-search]')
  const statusSel = root.querySelector('[data-filter-status]')
  const sortSel = root.querySelector('[data-sort]')
  const dialog = root.querySelector('[data-add-dialog]')
  const form = root.querySelector('[data-add-form]')
  const formError = root.querySelector('[data-form-error]')
  if (!tbody || !side) return
  const all = () => [...tbody.querySelectorAll('tr[data-customer]')]
  let selected = all()[0] ? customerFromRow(all()[0]).id : null

  const byId = (id) => {
    const tr = all().find((r) => customerFromRow(r).id === id)
    return tr ? customerFromRow(tr) : null
  }

  function renderDetail(c) {
    selected = c.id
    for (const tr of all()) tr.classList.toggle('is-selected', customerFromRow(tr).id === c.id)
    side.innerHTML = detailHTML(c)
  }

  function apply() {
    const q = search ? search.value.trim().toLowerCase() : ''
    const st = statusSel ? statusSel.value : ''
    const list = all()
    let visible = 0
    for (const tr of list) {
      const c = customerFromRow(tr)
      const hit =
        (!q || `${c.name} ${c.place} ${c.contact}`.toLowerCase().includes(q)) && (!st || c.status === st)
      tr.hidden = !hit
      if (hit) visible += 1
    }
    const key = sortSel ? sortSel.value : 'name'
    const cmp =
      key === 'balance-desc'
        ? (a, b) => customerFromRow(b).balance - customerFromRow(a).balance
        : key === 'balance-asc'
          ? (a, b) => customerFromRow(a).balance - customerFromRow(b).balance
          : (a, b) => customerFromRow(a).name.localeCompare(customerFromRow(b).name)
    ;[...list].sort(cmp).forEach((tr) => tbody.appendChild(tr))
    if (count) count.textContent = `${visible} of ${list.length} customers`
    if (empty) empty.hidden = visible !== 0
    side.hidden = visible === 0
    const current = byId(selected)
    const currentVisible = current && all().some((tr) => !tr.hidden && customerFromRow(tr).id === selected)
    if (!currentVisible) {
      const first = all().find((tr) => !tr.hidden)
      if (first) renderDetail(customerFromRow(first))
    } else if (current) {
      renderDetail(current)
    }
  }

  const fail = (msg) => {
    if (!formError) return
    formError.textContent = msg
    formError.hidden = false
  }

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]')
    if (btn) {
      const a = btn.dataset.action
      if (a === 'record-add') {
        if (!dialog || !form) return
        form.reset()
        if (formError) formError.hidden = true
        dialog.showModal()
        const name = form.querySelector('input[name=name]')
        if (name) name.focus()
      } else if (a === 'record-cancel') {
        if (dialog) dialog.close()
      } else if (a === 'record-details') {
        const tr = btn.closest('tr[data-customer]')
        if (tr) renderDetail(customerFromRow(tr))
      } else if (a === 'record-new-estimate') {
        const id = btn.closest('[data-detail]')?.dataset.detail
        if (id) gotoEstimate(id, true)
      } else if (a === 'record-copy-email') {
        const id = btn.closest('[data-detail]')?.dataset.detail
        const c = id ? byId(id) : null
        if (c && c.email && c.email !== '—') {
          copy(c.email)
        } else {
          toast('No email on this record')
        }
      }
      return
    }
    const tr = e.target.closest('tr[data-customer]')
    if (tr && tr.closest('[data-records]') === root) renderDetail(customerFromRow(tr))
  })

  if (dialog) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close()
    })
  }

  if (search) search.addEventListener('input', apply)
  if (statusSel) statusSel.addEventListener('change', apply)
  if (sortSel) sortSel.addEventListener('change', apply)

  if (form && dialog) {
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      if (formError) formError.hidden = true
      const fd = new FormData(form)
      const name = String(fd.get('name') || '').trim()
      const phone = String(fd.get('phone') || '').trim()
      const email = String(fd.get('email') || '').trim()
      const address = String(fd.get('address') || '').trim()
      const status = String(fd.get('status') || 'New lead')
      if (!name) {
        fail('Enter a name for the customer.')
        return
      }
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        fail('That email does not look complete.')
        return
      }
      const c = {
        id: `c-${Date.now().toString(36)}`,
        name,
        place: 'Fort Collins',
        contact: email || phone || '—',
        phone: phone || '—',
        phoneHref: phone.replace(/\D/g, '') || '',
        email: email || '—',
        address: address || 'Fort Collins, CO',
        status,
        balance: 0,
        initials: initialsFor(name),
        photo: '',
      }
      tbody.insertAdjacentHTML('beforeend', rowHTML(c))
      search.value = ''
      statusSel.value = ''
      apply()
      renderDetail(c)
      dialog.close()
      const undo = () => {
        root.querySelector(`tr[data-customer="${CSS.escape(c.id)}"]`)?.remove()
        apply()
      }
      if (e.submitter?.dataset.action === 'record-save-estimate') {
        gotoEstimate(c.id, false)
      } else {
        toast('Customer added', undo)
      }
    })
  }

  apply()
  return { byId }
}

function lineRowHTML(l) {
  return `<tr data-line="${escAttr(l.id)}">
      <td><input class="h-input rec-desc" type="text" value="${escAttr(l.desc)}" aria-label="Line item description" maxlength="120"></td>
      <td><input class="h-input rec-qty" type="number" min="0" max="9999" step="1" value="${l.qty}" aria-label="Quantity for ${escAttr(l.desc)}" inputmode="numeric"></td>
      <td><input class="h-input rec-price" type="number" min="0" max="1000000" step="0.01" value="${(l.price / 100).toFixed(2)}" aria-label="Unit price in dollars for ${escAttr(l.desc)}" inputmode="decimal"></td>
      <td class="rec-num" data-amount>${moneyHTML(l.qty * l.price)}</td>
      <td class="rec-act"><button type="button" class="h-btn h-square h-ghost" aria-label="Remove line" title="Remove line" data-action="record-remove-line">${icon('trash-2')}</button></td>
    </tr>`
}

function initEstimates(root, wasm, findCustomer) {
  if (!root) return { goto: () => {} }
  const linesBody = root.querySelector('[data-lines]')
  const customerSel = root.querySelector('[data-est-customer]')
  const statusSel = root.querySelector('[data-est-status]')
  const badge = root.querySelector('[data-est-badge]')
  const discountInput = root.querySelector('[data-discount]')
  const taxSel = root.querySelector('[data-tax]')
  const notes = root.querySelector('[data-notes]')
  const saved = root.querySelector('[data-saved]')
  const descInput = root.querySelector('[data-f-desc]')
  const qtyInput = root.querySelector('[data-f-qty]')
  const priceInput = root.querySelector('[data-f-price]')
  const cell = (name) => root.querySelector(`[data-total="${name}"]`)
  if (!linesBody) return { goto: () => {} }
  let seq = 1000

  const readLines = () =>
    [...linesBody.querySelectorAll('tr[data-line]')].map((tr) => ({
      id: tr.dataset.line,
      desc: tr.querySelector('.rec-desc')?.value ?? '',
      qty: clampInt(tr.querySelector('.rec-qty')?.value, 0, 9999),
      price: clampInt(Math.round(Number(tr.querySelector('.rec-price')?.value) * 100), 0, 100000000),
      row: tr,
    }))

  function paint() {
    const lines = readLines()
    let sub = 0
    for (const l of lines) {
      const amt = l.qty * l.price
      sub += amt
      const cellAmt = l.row.querySelector('[data-amount]')
      if (cellAmt) cellAmt.innerHTML = moneyHTML(amt)
    }
    const disc = discountInput ? clampInt(discountInput.value, 0, 100) : 0
    const bps = taxSel ? clampInt(taxSel.value, 0, 10000) : 0
    const over = sub > 2000000000
    root.querySelector('[data-over]').hidden = !over
    for (const btn of root.querySelectorAll('.rec-totals button')) btn.disabled = over
    if (over) {
      for (const name of ['subtotal', 'discount', 'tax', 'total']) cell(name).textContent = '—'
      return
    }
    const total = wasm.total(sub, disc, bps)
    const discounted = wasm.total(sub, disc, 0)
    if (cell('subtotal')) cell('subtotal').innerHTML = moneyHTML(sub)
    if (cell('discount')) cell('discount').innerHTML = moneyHTML(discounted - sub)
    if (cell('tax')) cell('tax').innerHTML = moneyHTML(total - discounted)
    if (cell('total')) cell('total').innerHTML = moneyHTML(total)
    return { lines, sub, disc, bps, total }
  }

  function normalize() {
    discountInput.value = String(clampInt(discountInput.value, 0, 100))
    for (const l of readLines()) {
      l.row.querySelector('.rec-qty').value = String(l.qty)
      l.row.querySelector('.rec-price').value = (l.price / 100).toFixed(2)
    }
    paint()
  }

  function paintBadge() {
    if (badge && statusSel) badge.innerHTML = badgeHTML(statusSel.value)
  }

  function snapshot() {
    const s = paint()
    return {
      v: 1,
      customer: customerSel ? customerSel.value : '',
      customerLabel: customerSel.selectedOptions[0]?.textContent,
      status: statusSel ? statusSel.value : 'Draft',
      discount: s.disc,
      tax: taxSel ? taxSel.value : '755',
      notes: notes ? notes.value : '',
      lines: s.lines.map((l) => ({ id: l.id, desc: l.desc, qty: l.qty, price: l.price })),
      savedAt: new Date().toISOString(),
    }
  }

  function restore(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.lines)) return false
    if (customerSel && d.customer) {
      if (![...customerSel.options].some((o) => o.value === d.customer) && findCustomer) {
        const c = findCustomer(d.customer)
        if (c) customerSel.add(new Option(`${c.name} — ${c.place}`, c.id))
        else if (typeof d.customerLabel === 'string') customerSel.add(new Option(d.customerLabel, d.customer))
        else return false
      }
      if ([...customerSel.options].some((o) => o.value === d.customer)) customerSel.value = d.customer
    }
    if (statusSel && d.status) {
      if ([...statusSel.options].some((o) => o.value === d.status || o.text === d.status))
        statusSel.value = d.status
    }
    if (discountInput) discountInput.value = String(clampInt(d.discount, 0, 100))
    if (taxSel) taxSel.value = String(clampInt(d.tax, 0, 10000))
    if (notes && typeof d.notes === 'string') notes.value = d.notes.slice(0, 500)
    linesBody.innerHTML = d.lines
      .slice(0, 60)
      .map((l) =>
        lineRowHTML({
          id: `l-${seq++}`,
          desc: String(l.desc ?? '').slice(0, 120),
          qty: clampInt(l.qty, 0, 9999),
          price: clampInt(l.price, 0, 100000000),
        }),
      )
      .join('')
    paintBadge()
    paint()
    return true
  }

  linesBody.addEventListener('input', (e) => {
    if (e.target.matches('.rec-desc, .rec-qty, .rec-price')) paint()
  })
  linesBody.addEventListener('change', (e) => {
    if (e.target.matches('.rec-qty, .rec-price')) normalize()
  })
  if (discountInput) discountInput.addEventListener('input', paint)
  if (discountInput) discountInput.addEventListener('change', normalize)
  if (taxSel) taxSel.addEventListener('change', paint)
  if (statusSel) statusSel.addEventListener('change', paintBadge)

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]')
    if (!btn) return
    const a = btn.dataset.action
    if (a === 'record-add-line') {
      if (linesBody.children.length >= 60) return toast('The sample estimate accepts up to 60 lines.')
      if (!qtyInput.reportValidity() || !priceInput.reportValidity()) return
      const desc = (descInput?.value ?? '').trim()
      if (!desc) {
        toast('Describe the line item first')
        if (descInput) descInput.focus()
        return
      }
      const l = {
        id: `l-${seq++}`,
        desc: desc.slice(0, 120),
        qty: clampInt(qtyInput?.value, 0, 9999, 1),
        price: clampInt(Math.round(Number(priceInput?.value) * 100), 0, 100000000),
      }
      linesBody.insertAdjacentHTML('beforeend', lineRowHTML(l))
      if (descInput) descInput.value = ''
      if (qtyInput) qtyInput.value = '1'
      if (priceInput) priceInput.value = ''
      paint()
      const undo = () => {
        linesBody.querySelector(`tr[data-line="${CSS.escape(l.id)}"]`)?.remove()
        paint()
      }
      toast('Line added', undo)
    } else if (a === 'record-remove-line') {
      const tr = btn.closest('tr[data-line]')
      if (!tr) return
      const l = readLines().find((x) => x.id === tr.dataset.line) ?? {
        id: tr.dataset.line,
        desc: '',
        qty: 0,
        price: 0,
      }
      const index = [...linesBody.children].indexOf(tr)
      tr.remove()
      paint()
      toast('Line removed', () => {
        const html = lineRowHTML(l)
        const ref = linesBody.children[index]
        if (ref) ref.insertAdjacentHTML('beforebegin', html)
        else linesBody.insertAdjacentHTML('beforeend', html)
        paint()
      })
    } else if (a === 'record-save-draft') {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot()))
        const when = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        if (saved) saved.textContent = `Draft saved ${when} in this browser`
        toast('Draft saved')
      } catch {
        toast('Could not save in this browser')
      }
    } else if (a === 'record-copy-summary') {
      const s = paint()
      const who = customerSel ? (customerSel.options[customerSel.selectedIndex]?.text ?? '') : ''
      const lines = s.lines
        .map((l) => `- ${l.desc} × ${l.qty} @ ${usd(l.price)} = ${usd(l.qty * l.price)}`)
        .join('\n')
      copy([`EST-2026-0147 · ${who}`, lines, `Total ${usd(s.total)} (sample)`].join('\n'))
    } else if (a === 'record-print') {
      window.print()
    }
  })

  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw) {
      const ok = restore(JSON.parse(raw))
      if (ok && saved) saved.textContent = 'Draft restored from this browser'
    }
  } catch {
    /* start from the sample lines */
  }

  paintBadge()
  paint()

  const goto = (id) => {
    if (!customerSel) return false
    if (![...customerSel.options].some((o) => o.value === id) && findCustomer) {
      const c = findCustomer(id)
      if (c) customerSel.add(new Option(`${c.name} — ${c.place}`, c.id))
    }
    if ([...customerSel.options].some((o) => o.value === id)) {
      customerSel.value = id
      return true
    }
    return false
  }
  return { goto }
}

export function initRecords(wasm) {
  const customersRoot = document.querySelector("[data-records='customers']")
  const estimatesRoot = document.querySelector("[data-records='estimates']")
  let estApi = null
  let custApi = null
  const findCustomer = (id) => (custApi ? custApi.byId(id) : null)
  const gotoEstimate = (id, announce) => {
    const c = findCustomer(id)
    if (estApi) estApi.goto(id)
    if (location.hash !== '#estimates') location.hash = '#estimates'
    if (announce && c) toast(`Estimate opened for ${c.name}`)
  }
  custApi = initCustomers(customersRoot, gotoEstimate)
  estApi = initEstimates(estimatesRoot, wasm, findCustomer)
}
