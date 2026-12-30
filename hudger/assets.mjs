import { ICONS } from '@kineticons/core/icons'
import { stringify, render, stylesheet, VARIANTS } from '@kineticons/core'

const catalog = new Map(ICONS.map((icon) => [icon.name, icon]))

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

if (import.meta.main) {
  const [input, out, manifest] = Bun.argv.slice(2)
  if (!input || !out) throw new Error('Usage: bun hudger/assets.mjs INPUT.html OUTPUT_DIR')
  const used = new Set()
  const write = (path, data) => Bun.write(`${out}/assets/${path}`, data)
  const fonts = ['manrope', 'jetbrains-mono', 'gabarito']
  if (manifest) {
    const pages = (await Bun.file(manifest).text()).trim().split('\n')
    for (const name of pages) {
      if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Invalid page name: ${name}`)
      const source = await Bun.file(`out/${name}.html`).text()
      await Bun.write(`${out}/${name}.html`, resolveIcons(source, used))
    }
    fonts.push('literata', 'archivo', 'schibsted-grotesk')
  }
  const html = resolveIcons(await Bun.file(input).text(), used)
  const css = stylesheet([...used])
  const files = Array.from(new Bun.Glob('*.css').scanSync(import.meta.dir)).sort()
  const kit = await Promise.all(files.map((file) => Bun.file(`${import.meta.dir}/${file}`).text()))
  await write('kit.css', [css, ...kit].join('\n'))
  for (const file of new Bun.Glob('assets/*.svg').scanSync(import.meta.dir)) {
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
