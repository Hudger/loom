import { initMedia } from './media.js'

// Numeric ABI: same fields in the same order as wasm/bridge/masonry.blood.
// All rates are read from the Blood-generated options, not a JS price list.
const FILLS = ['#dccdaa', '#cdbb90', '#e6dabd']

export function takeoff(wasm, spec) {
  const { lengthFt, heightFt, faces, stone, cap, wastePct } = spec
  const metric = (key) =>
    wasm.wall(key, lengthFt, heightFt, faces, Number(cap), wastePct, stone.coverage, stone.priceCents)
  return {
    face: metric(0),
    courses: metric(1),
    tons: metric(2) / 10,
    pallets: metric(3),
    materials: metric(4),
    capCents: metric(5),
    labor: metric(6),
    installed: metric(7),
  }
}

export function initMasonry(root, wasm) {
  initMedia(root)
  const [length, height] = root.querySelectorAll('.h-m-field .h-stepper input')
  const waste = root.querySelector('[name=waste]')
  const ticket = root.querySelector('.h-m-take')
  const figure = root.querySelector('.h-m-elev')
  const cells = [...ticket.querySelectorAll('output[data-key]')]
  const quote = () => {
    if (!length.validity.valid || !height.validity.valid) return null
    const stone = root.querySelector('[name=stone]:checked') || root.querySelector('[name=stone]')
    if (!stone) return null
    const { name, price, coverage } = stone.dataset
    const spec = {
      lengthFt: length.valueAsNumber,
      heightFt: height.valueAsNumber,
      faces: Number(root.querySelector('[name=faces]:checked').value),
      stone: { name, priceCents: Number(price), coverage: Number(coverage) },
      cap: root.querySelector('[name=cap]').checked,
      wastePct: waste.valueAsNumber,
    }
    return { spec, totals: takeoff(wasm, spec) }
  }
  function paint() {
    const data = quote()
    for (const button of root.querySelectorAll('[data-requires-wall]')) button.disabled = !data
    if (!data) {
      for (const cell of cells) cell.value = cell.dataset.key === 'installed' ? 'Check size' : '—'
      figure.hidden = true
      return
    }
    const { spec, totals: t } = data
    const values = {
      face: `${t.face} sq ft`,
      courses: `${t.courses} lifts`,
      tons: formatTons(t.tons),
      pallets: t.pallets === 1 ? '1 pallet' : `${t.pallets} pallets`,
      materials: formatMoney(t.materials + t.capCents),
      installed: formatMoney(t.installed),
    }
    for (const cell of cells) cell.value = values[cell.dataset.key]
    ticket.querySelector('[data-stone-name]').textContent = spec.stone.name
    figure.hidden = false
    renderElevation(figure, spec, t.courses)
    root.querySelector('.h-m-waste output').value = `${spec.wastePct}%`
    waste.setAttribute('aria-valuetext', `${spec.wastePct} percent`)
  }
  root.addEventListener('input', paint)
  paint()
  return { quote, paint }
}
export function formatTons(tons) {
  return `${tons.toFixed(1)} t`
}

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

export function formatMoney(cents) {
  return money.format(cents / 100)
}

function rect(x, y, w, h, fill) {
  if (!(w > 0 && h > 0)) return ''
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}"/>`
}

function row(y, h, w, stones, course, half) {
  let out = ''
  if (half) {
    const base = w / stones
    const lead = base / 2
    out += rect(1, y + 1, lead - 1, h - 2, FILLS[course % 3])
    let x = lead
    for (let k = 0; k < stones - 1; k += 1) {
      out += rect(x + 1, y + 1, base - 1, h - 2, FILLS[(course + k + 1) % 3])
      x += base
    }
    if (x < w) out += rect(x + 1, y + 1, w - x - 1, h - 2, FILLS[(course + stones) % 3])
  } else {
    for (let k = 0; k < stones; k += 1) {
      const x0 = (k * w) / stones
      const x1 = ((k + 1) * w) / stones
      out += rect(x0 + 1, y + 1, x1 - x0 - 1, h - 2, FILLS[(course + k) % 3])
    }
  }
  return out
}

// Repaint the fallback SVG inside a .h-m-elev figure. Keeps true scale:
// one unit is a tenth of a foot on both axes.
function renderElevation(figure, { lengthFt, heightFt, cap }, courses) {
  const svg = figure.querySelector('svg')
  if (!svg) return
  const len = Math.max(0, Math.round(lengthFt * 10))
  const wallH = Math.max(0, Math.round(heightFt * 10))
  if (!len || !wallH) return
  const per = Math.max(2, Math.floor((lengthFt * 3) / 4))
  let body = `<rect x="0" y="0" width="${len}" height="${wallH}" fill="#241f16"/>`
  for (let j = 0; j < courses; j += 1) {
    const y0 = (j * wallH) / courses
    const y1 = ((j + 1) * wallH) / courses
    body += row(y0, y1 - y0, len, per, j, j % 2 === 1)
  }
  const capH = 7
  const totalH = cap ? wallH + capH : wallH
  if (cap) {
    const count = Math.max(2, Math.floor((lengthFt * 3) / 2))
    for (let k = 0; k < count; k += 1) {
      const x0 = (k * len) / count
      const x1 = ((k + 1) * len) / count
      body += rect(x0 + 1, wallH + 1, x1 - x0 - 1, capH - 2, '#b9a06c')
    }
  }
  const dims =
    `<line x1="0" y1="${totalH + 8}" x2="${len}" y2="${totalH + 8}"/>` +
    `<text x="${len / 2}" y="${totalH + 21}">${lengthFt} FT</text>` +
    `<line x1="${len + 8}" y1="0" x2="${len + 8}" y2="${wallH}"/>` +
    `<text x="${len + 13}" y="${wallH / 2}">${heightFt} FT</text>`
  svg.setAttribute('viewBox', `-4 -6 ${len + 34} ${totalH + 30}`)
  svg.innerHTML = `<g transform="translate(0 ${totalH}) scale(1 -1)">${body}</g>` + dims
  figure.dataset.length = String(lengthFt)
  figure.dataset.height = String(heightFt)
  figure.dataset.cap = String(cap)
  const summary = `${lengthFt} foot by ${heightFt} foot wall, ${courses} courses`
  figure.setAttribute('aria-label', `Dry-stack elevation: ${summary}`)
  const note = figure.querySelector('figcaption')
  if (note) note.textContent = `${summary} · one face shown`
}
