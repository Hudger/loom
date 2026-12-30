// Use the same stable routes in the preview, search results, verifier and picture gallery.
export function componentRoute(group, title) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  if (!slug) throw Error(`Missing component name in ${group}`)
  return `#${group}/${slug}`
}

export function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[_\W]+/g, ' ')
    .trim()
}

export function matches(text, query) {
  return normalize(query)
    .split(' ')
    .every((word) => text.includes(word))
}

// Prefer a named destination over a longer example that merely mentions it.
// Keep the query literal for API names, including namespaces and underscores.
export function searchRank(entry, query) {
  const name = normalize(entry.title)
  const q = normalize(query)
  if (!q) return Infinity
  if (name === q || entry.aliases?.includes(q)) return 0
  if (entry.functions?.length && normalize(entry.functions[0]) === q) return 1
  if (entry.functions?.some((fn) => normalize(fn) === q)) return 2
  if (name.startsWith(q)) return 2
  if (matches(name, q)) return 3
  if (entry.functions?.some((fn) => normalize(fn).includes(q))) return 4
  if (entry.text && matches(entry.text, q)) return 5
  return Infinity
}

export const savedRoute = '#components/saved'
export const starterSets = {
  service: ['#promo/split-intro', '#promo/trust-strip', '#promo/feature-checklist', '#promo/tier-pricing', '#promo/faq-group', '#promo/contact-strip'],
  intake: ['#fields/service-address', '#fields/phone-and-extension', '#fields/service-date-range', '#fields/arrival-time-window', '#fields/extra-service-chips'],
  crew: ['#scheduling/visit-planner', '#crm/crew-day-sheet', '#crm/dispatch-inbox'],
  office: ['#reports/operations-dashboard', '#crm/sales-pipeline', '#billing/invoice-worklist'],
}

// When a shelf is filtered, swap adjacent *visible* entries without moving
// any hidden bookmarks. Never alter the source list in place.
export function moveSaved(order, visible, route, offset) {
  const index = visible.indexOf(route)
  const source = order.indexOf(route)
  const target = order.indexOf(visible[index + offset])
  if (index < 0 || source < 0 || target < 0 || Math.abs(offset) !== 1) return order
  const next = order.slice()
  next[source] = order[target]
  next[target] = route
  return next
}

export function composition(snippets, gap = '') {
  const lines = snippets.map((snippet) => `    body.push(${snippet.replaceAll('\n', '\n    ')})`)
  const wrap = ['Snug', 'Regular', 'Roomy', 'Wide'].includes(gap)
  const result = wrap ? `hudger.stack(body, .${gap})` : 'body'
  return ['pub fn components() -> str {', '    let body: str = ""', ...lines, `    ${result}`, '}'].join('\n')
}

export function starterModule(source) {
  const deps = source.includes('body.push(apps.') ? 'hudger and apps (Blood Web)' : 'hudger'
  return `namespace starter\n\n// Dependencies: ${deps}. Run the Hudger asset pass on the page.\n${source}\n`
}
