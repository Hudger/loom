import { ICONS } from '@kineticons/core/icons'
import { stringify, render, stylesheet, VARIANTS } from '@kineticons/core'

const catalog = new Map(ICONS.map((icon) => [icon.name, icon]))

// Blood Web owns its DOM. Paint Kineticons without replacing nodes the
// reconciler tracks, including symbols that only appear after interaction.
export function islandIcons(names) {
  return [...new Set(names)]
    .map((name) => {
      const icon = catalog.get(name)
      if (!icon) throw Error(`Unknown Blood Web icon: ${name}`)
      const svg = stringify(render(icon, { size: 20, variant: 'outline' }))
      const mask = Buffer.from(svg).toString('base64')
      return `[data-wicon="${name}"]{--wicon:url("data:image/svg+xml;base64,${mask}")}`
    })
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

// One ordered 8×8 threshold field, repeated along the x axis. The same
// transparent mask can be painted by any theme or series, with no JS runtime.
export function ditherTile() {
  let ranks = [[0]]
  for (let n = 1; n < 8; n *= 2) {
    const quad = [
      [0, 2],
      [3, 1],
    ]
    const previous = ranks
    ranks = Array.from({ length: n * 2 }, (_, y) =>
      Array.from(
        { length: n * 2 },
        (_, x) => 4 * previous[y % n][x % n] + quad[Math.floor(y / n)][Math.floor(x / n)],
      ),
    )
  }
  let pixels = ''
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 8; x++) {
      if (ranks[y % 8][x] < 64 - y) pixels += `M${x},${y}h1v1h-1z`
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 64" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="${pixels}"/></svg>`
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
      await Bun.write(`${out}/${name}.html`, resolveIcons(source, used))
    }
    fonts.push('literata', 'archivo', 'schibsted-grotesk')
  }
  const html = resolveIcons(await Bun.file(input).text(), used)
  let css = stylesheet([...used])
  if (manifest) {
    const names = (await Bun.file('hudger_web/icons.txt').text()).trim().split(/\s+/)
    css += '\n' + islandIcons(names)
  }
  const files = Array.from(new Bun.Glob('*.css').scanSync(import.meta.dir)).sort()
  const kit = await Promise.all(files.map((file) => Bun.file(`${import.meta.dir}/${file}`).text()))
  const masks = `:root{--hudger-dither:url("data:image/svg+xml,${encodeURIComponent(ditherTile())}")}`
  await write('kit.css', [...display, css, masks, ...kit].join('\n'))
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
