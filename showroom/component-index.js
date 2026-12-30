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

export function composition(snippets) {
  const lines = snippets.map((snippet) => `    body.push(${snippet.replaceAll('\n', '\n    ')})`)
  return ['pub fn components() -> str {', '    let body: str = ""', ...lines, '    body', '}'].join('\n')
}
