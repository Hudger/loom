import { ICONS } from '@kineticons/core/icons'
import { stringify, render, stylesheet, VARIANTS } from '@kineticons/core'

const catalog = new Map(ICONS.map((icon) => [icon.name, icon]))

function iconUrl(name, color = 'currentColor') {
  const icon = catalog.get(name)
  if (!icon) throw Error(`Unknown Blood Web icon: ${name}`)
  const svg = stringify(render(icon, { size: 20, variant: 'outline' })).replaceAll('currentColor', color)
  return `url("data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}")`
}

function selectIcons() {
  return `:root{--select-arrow:${iconUrl('chevron-down', '#55545c')};--select-search:${iconUrl('search')};--select-check:${iconUrl('check')}}
:root[data-theme="dark"]{--select-arrow:${iconUrl('chevron-down', '#c5c4cc')}}`
}

// Blood Web owns its DOM. Paint Kineticons without replacing nodes the
// reconciler tracks, including symbols that only appear after interaction.
export function islandIcons(names) {
  return [...new Set(names)]
    .map((name) => `[data-wicon="${name}"]{--wicon:${iconUrl(name)}}`)
    .join('\n')
}

function resolveIcons(html, used) {
  const missing = new Set()
  const content = html.replace(
    /<i data-ki='([^']*)' data-size='(\d+)' data-style='([^']*)'><\/i>/g,
    (_, name, size, variant) => {
      const icon = catalog.get(name)
      if (!icon) {
        missing.add(name)
        return ''
      }
      if (!VARIANTS.includes(variant)) throw new Error(`Unknown icon style: ${variant}`)
      used.add(icon)
      return stringify(render(icon, { size: Number(size), variant, className: 'h-icon' }))
    },
  )
  if (missing.size) throw new Error(`Unknown Kineticons: ${[...missing].join(', ')}`)
  return content
}

// Resolve the markers emitted by hudger.icon. Only ship CSS for drawings in this build.
export function inlineIcons(html) {
  const used = new Set()
  return { html: resolveIcons(html, used), css: stylesheet([...used]) }
}

// Only full documents with real controls need the browser module. Leave
// snippets, code samples and pages without selects alone.
export function withDropdowns(html) {
  let needed = false
  return new HTMLRewriter()
    .on('select', { element() { needed = true } })
    .on('body', { element(body) {
      body.onEndTag(tag => {
        if (needed) tag.before('<script type="module" src="assets/select-boot.js"></script>', { html: true })
      })
    } })
    .transform(html)
}

// Each rank switches on at a different depth. Only that depth is relative:
// without a viewBox, the pattern cells stay square even on unequal columns.
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const cluster = [12, 5, 6, 13, 4, 0, 1, 7, 11, 3, 2, 8, 15, 10, 9, 14]

export function ditherTile(ranks = bayer, cell = 2) {
  const pitch = 4 * cell
  const layers = ranks.map((rank, i) => {
    const x = (i % 4) * cell
    const y = Math.floor(i / 4) * cell
    return `<pattern id="p${rank}" patternUnits="userSpaceOnUse" width="${pitch}" height="${pitch}"><rect x="${x}" y="${y}" width="${cell}" height="${cell}"/></pattern><rect y="${rank * 6}%" width="100%" height="100%" fill="url(#p${rank})"/>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">${layers.join('')}</svg>`
}

// The showroom, installed kit and script-free Canvas exports share one plate.
export function chartMasks() {
  // Encode the nested paint references too: an export contains data URLs only.
  const url = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg).replaceAll('(', '%28').replaceAll(')', '%29')}")`
  return `:root{--hudger-dither:${url(ditherTile())};--hudger-cluster:${url(ditherTile(cluster))};--hudger-coarse:${url(ditherTile(bayer, 3))}}`
}

if (import.meta.main) {
  const [input, out, manifest] = Bun.argv.slice(2)
  if (!input || !out) throw new Error('Usage: bun hudger/assets.mjs INPUT.html OUTPUT_DIR')
  const used = new Set()
  const write = (path, data) => Bun.write(`${out}/assets/${path}`, data)
  const fonts = ['manrope', 'jetbrains-mono']
  const display = []
  if (manifest) {
    // Only the showroom opts in. Never bundle private webfonts in consumer builds.
    for (const [cut, weight] of [['Regular', 400], ['Medium', 500]]) {
      const face = Bun.file(`out/brand/Recoleta-${cut}.woff2`)
      if (!(await face.exists())) continue
      const path = `recoleta-${cut.toLowerCase()}.woff2`
      await write(path, face)
      display.push(`@font-face{font-family:Recoleta;font-weight:${weight};font-display:swap;src:url(${path}) format("woff2")}`)
    }
    const pages = (await Bun.file(manifest).text()).trim().split('\n')
    for (const name of pages) {
      if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Invalid page name: ${name}`)
      const source = await Bun.file(`out/${name}.html`).text()
      await Bun.write(`${out}/${name}.html`, withDropdowns(resolveIcons(source, used)))
    }
    fonts.push('literata', 'archivo', 'schibsted-grotesk')
  }
  const html = withDropdowns(resolveIcons(await Bun.file(input).text(), used))
  let css = stylesheet([...used])
  if (manifest) {
    const names = (await Bun.file('hudger_web/icons.txt').text()).trim().split(/\s+/)
    css += '\n' + islandIcons(names)
  }
  const files = Array.from(new Bun.Glob('*.css').scanSync(import.meta.dir)).sort()
  const kit = await Promise.all(files.map((file) => Bun.file(`${import.meta.dir}/${file}`).text()))
  await write('kit.css', [...display, css, chartMasks(), selectIcons(), ...kit].join('\n'))
  for (const file of new Bun.Glob('assets/**/*.{svg,png,gif}').scanSync(import.meta.dir)) {
    await Bun.write(`${out}/${file}`, Bun.file(`${import.meta.dir}/${file}`))
  }
  for (const file of new Bun.Glob('*.js').scanSync(import.meta.dir)) {
    await write(file, Bun.file(`${import.meta.dir}/${file}`))
  }
  for (const name of fonts) {
    const path = `node_modules/@fontsource-variable/${name}`
    const axes = ['literata', 'archivo'].includes(name) ? 'standard' : 'wght'
    await write(`${name}.woff2`, Bun.file(`${path}/files/${name}-latin-${axes}-normal.woff2`))
    await write(`${name}-LICENSE.txt`, Bun.file(`${path}/LICENSE`))
  }
  for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
    await write(`kineticons-${file}`, Bun.file(`node_modules/@kineticons/core/${file}`))
  }
  await Bun.write(`${out}/index.html`, html)
}
