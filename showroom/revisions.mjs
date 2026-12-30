// Preview builds reuse filenames. Give each changed response a new cache key
// without changing the source samples, the pinned runtime or consumer builds.
const versions = new Map()
async function revision(path) {
  if (!versions.has(path)) {
    const bytes = await Bun.file(`dist/${path}`).bytes()
    const hash = new Bun.CryptoHasher('sha256').update(bytes).digest('hex').slice(0, 16)
    versions.set(path, `?v=${hash}`)
  }
  return versions.get(path)
}

// Font preloads and CSS must request exactly the same URL. Hash the resulting
// CSS, not its input, so a replacement font also invalidates its stylesheet.
for (const name of ['loom.css', 'studio-base.css']) {
  const path = `dist/assets/${name}`
  const css = await Bun.file(path).text()
  const fonts = /url\(([\w-]+\.woff2)\)/g
  for (const [, file] of css.matchAll(fonts)) await revision(`assets/${file}`)
  await Bun.write(path, css.replace(fonts, (_, file) => `url(${file}${versions.get(`assets/${file}`)})`))
}

// A query on site.js alone doesn't propagate to its static or lazy imports.
const imports = {}
for (const file of [...new Bun.Glob('*.{js,wasm}').scanSync('dist/assets')].sort()) {
  if (!/^[\w.-]+\.(js|wasm)$/.test(file)) continue
  const path = `assets/${file}`
  imports[`./${path}`] = `./${path}${await revision(path)}`
}
const map = `<script type="importmap">${JSON.stringify({ imports })}</script>`
const pages = (await Bun.file('out/sites.txt').text()).trim().split('\n')
for (const slug of ['index', ...pages]) {
  const path = `dist/${slug}.html`
  const source = await Bun.file(path).text()
  const html = new HTMLRewriter()
    .on('head > title', { element: (tag) => { tag.after(map, { html: true }) } })
    .on('[src], [href], [data-bw-src]', {
      async element(tag) {
        for (const attr of ['src', 'href', 'data-bw-src']) {
          const value = tag.getAttribute(attr)
          if (/^assets\/[\w./-]+$/.test(value) && !value.includes('..')) {
            tag.setAttribute(attr, value + await revision(value))
          }
        }
      },
    })
    .transform(new Response(source))
  await Bun.write(path, await html.text())
}
