// One script-free file, using the scene's initial values rather than private
// edits made in the live preview. `read` is a trusted local asset loader.
export async function standalone(engine, source, read, dark = false) {
  const result = engine.render(source)
  if (result.error) throw Error(result.error)
  const css = new TextDecoder().decode(await read('canvas-print.css'))
  let body = result.html
  // Only replace image tags authored by hudger.clay, never look for paths
  // in model copy. A description may itself contain the literal file name.
  const sources = [...body.matchAll(/<img src="assets\/(clay\/[a-z]+\.png)"/g)]
  const images = new Map()
  let total = 0
  for (const [, name] of sources) {
    if (!images.has(name)) {
      const bytes = await read(name)
      let binary = ''
      for (let i = 0; i < bytes.length; i += 16384)
        binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
      images.set(name, btoa(binary))
    }
    total += images.get(name).length
    if (total > 8 * 1024 * 1024) throw Error('Too much embedded art. Use fewer images to export.')
  }
  body = body
    .replace(
      /<img src="assets\/(clay\/[a-z]+\.png)"/g,
      (_, name) => `<img src="data:image/png;base64,${images.get(name)}"`,
    )
    .replace(/<(input|button|select) /g, '<$1 disabled ')
    .replace(/(<img [^>]+)loading="lazy"/g, '$1loading="eager"')
  return `<!doctype html><html lang="en" data-theme="${dark ? 'dark' : 'light'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Hudger Canvas</title><style>${css}</style></head>
<body><main>${body}</main></body></html>`
}
