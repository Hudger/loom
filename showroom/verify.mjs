// Run after a fresh build. Check what consumers actually receive, including the rendered source tabs.
import { $ } from 'bun'
import assert from 'node:assert/strict'
import { takeoff } from '../hudger/masonry.js'

const pages = (await Bun.file('out/sites.txt').text()).trim().split('\n')
assert.equal(new Set(pages).size, pages.length, 'duplicate Studio slug')
const required = new Set()
const snippets = []
const references = ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']
const element = (callback) => ({ element: callback })
for (const slug of ['index', ...pages]) {
  const ids = new Set()
  const refs = new Set()
  const routes = new Set(['overview'])
  const links = []
  const source = await Bun.file(`dist/${slug}.html`).text()
  assert.ok(!source.includes('<i data-ki='), `unresolved icon in ${slug}`)
  new HTMLRewriter()
    .on(
      '*',
      element((node) => {
        const id = node.getAttribute('id')
        if (id) {
          assert.ok(!ids.has(id), `${slug}: duplicate id ${id}`)
          ids.add(id)
        }
        for (const name of references) {
          const values = node.getAttribute(name)
          if (values) values.split(/\s+/).forEach((target) => refs.add(target))
        }
        for (const attr of ['data-page', 'data-template']) {
          const route = node.getAttribute(attr)
          if (route) routes.add(route)
        }
        for (const attr of ['src', 'href']) {
          const dest = node.getAttribute(attr)
          if (dest?.startsWith('assets/')) required.add(dest.split(/[?#]/)[0])
          if (dest?.match(/^[a-z][a-z0-9-]*\.html(?:[?#]|$)/)) {
            assert.ok(pages.includes(dest.split('.')[0]), `${slug}: missing page ${dest}`)
          }
          if (dest?.startsWith('#') && dest.length > 1) links.push(dest.slice(1))
        }
      }),
    )
    .on('section.spec pre code', {
      element() {
        snippets.push('')
      },
      text(chunk) {
        snippets[snippets.length - 1] += chunk.text
      },
    })
    .transform(source)
  for (const id of refs) assert.ok(ids.has(id), `${slug}: missing label or control ${id}`)
  for (const target of links)
    assert.ok(ids.has(target) || (slug === 'index' && routes.has(target)), `${slug}: missing #${target}`)
  if (slug !== 'index') {
    const original = await Bun.file(`showroom/${slug}.blood`).text()
    assert.equal(
      await Bun.file(`dist/assets/${slug}.blood`).text(),
      original,
      `stale Blood source for ${slug}`,
    )
  }
}
for (const file of required) assert.ok(Bun.file(`dist/${file}`).size > 0, `missing ${file}`)
console.log(`Verified ${pages.length + 1} pages and ${required.size} referenced assets.`)
const { instance } = await WebAssembly.instantiate(
  await Bun.file('dist/assets/hudger.wasm').arrayBuffer(),
  {},
)
instance.exports.__wasm_call_ctors?.()
const wall = {
  lengthFt: 24,
  heightFt: 3,
  faces: 2,
  cap: true,
  wastePct: 10,
  stone: { coverage: 35, priceCents: 42000 },
}
assert.deepEqual(takeoff(instance.exports, wall), {
  face: 72,
  courses: 5,
  tons: 4.6,
  pallets: 4,
  materials: 193200,
  labor: 417600,
  capCents: 33600,
  installed: 644400,
})
assert.equal(takeoff(instance.exports, { ...wall, cap: false, faces: 1 }).installed, 514200)

const decode = (s) =>
  s
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
const examples = snippets.map((s) => decode(s).trim())
assert.ok(examples.length, 'no examples found')
for (const example of examples)
  assert.ok(example.startsWith('hudger.'), `Expected a Blood expression: ${example}`)
const dir = (await $`mktemp -d out/consumer.XXXXXXXX`.text()).trim()
await $`cp workspace.blood package.lock ${dir}/`
await $`mkdir ${dir}/showroom ${dir}/hudger ${dir}/bridge`
await $`cp hudger/*.blood ${dir}/hudger/`
await $`cp bridge/*.blood ${dir}/bridge/`
await Bun.write(`${dir}/showroom/package.blood`, Bun.file('showroom/package.blood'))
const checks = examples.map((expr) => `    assert !${expr}.is_empty()`).join('\n')
await Bun.write(`${dir}/showroom/main.blood`, `namespace showroom\npub fn main() {\n${checks}\n}\n`)
await $`blood run showroom.main`.cwd(dir)
console.log(`Compiled and rendered ${examples.length} gallery snippets as a fresh Blood consumer.`)
