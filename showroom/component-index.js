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

export function composition(snippets) {
  const lines = snippets.map((snippet) => `    body.push(${snippet.replaceAll('\n', '\n    ')})`)
  return ['pub fn components() -> str {', '    let body: str = ""', ...lines, '    body', '}'].join('\n')
}
