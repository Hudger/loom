// Include the real view function, not a second handwritten version of the example.
// Views are top-level Blood functions; only the closing brace starts at column one.
const input = Bun.file('out/showroom.html')
const source = await input.text()
const snippets = new Map()
for (const match of source.matchAll(/<samp data-source="([a-z]+)">/g)) {
  const name = match[1]
  if (snippets.has(name)) continue
  const file = await Bun.file(`apps/${name}.blood`).text()
  const views = new Map()
  for (const fn of file.matchAll(/^(?:priv|pub) fn (\w+)\([^\n]*\{\n[\s\S]*?^\}/gm)) {
    views.set(fn[1], fn[0])
  }
  snippets.set(name, views)
  await Bun.write(`dist/assets/${name}-app.blood`, file)
}
if (snippets.has('pipeline')) await Bun.write('dist/assets/sales-model.blood', Bun.file('apps/sales.blood'))

let view
const result = new HTMLRewriter()
  .on('[data-web-view]', {
    element(el) {
      view = el.getAttribute('data-web-view')
    },
  })
  .on('.view-source samp', {
    element(el) {
      const name = el.getAttribute('data-source')
      const body = snippets.get(name)?.get(view)
      if (!body) throw Error(`No such view: apps/${name}.blood: ${view}`)
      el.setInnerContent(body)
    },
  })
  .transform(source)
await Bun.write('out/showroom.html', result)