import assert from 'node:assert/strict'
import { createCanvas } from '../dist/assets/canvas.js'
import { standalone } from '../dist/assets/standalone.js'

for (const file of ['canvas.js', 'standalone.js', 'canvas.css']) {
  assert.equal(await Bun.file(`dist/assets/${file}`).text(), await Bun.file(`loom_canvas/${file}`).text())
}

const module = await WebAssembly.compile(await Bun.file('dist/assets/canvas.wasm').arrayBuffer())
assert.deepEqual(WebAssembly.Module.imports(module), [])
const scene = createCanvas(module)
const registry = await Bun.file('dist/assets/canvas-catalog.json').json()
const schema = await Bun.file('dist/assets/canvas.schema.json').json()
assert.equal(registry.length, 30)
const needed = new Set(registry.map((x) => x.name))
assert.deepEqual(
  schema.properties.elements.additionalProperties.oneOf.map((x) => x.$ref),
  registry.map((x) => `#/$defs/${x.name}`),
)

function native(source) {
  const { stdout, stderr, exitCode } = Bun.spawnSync(['out/canvas'], {
    stdin: Buffer.from(source),
    stderr: 'pipe',
  })
  return { html: stdout.toString(), error: stderr.toString().trim(), exitCode }
}
let count = 0
for (const file of new Bun.Glob('*.json').scanSync('canvas/examples')) {
  const source = await Bun.file(`canvas/examples/${file}`).text()
  assert.equal(await Bun.file(`dist/assets/scenes/${file}`).text(), source)
  for (const el of Object.values(JSON.parse(source).elements)) needed.delete(el.type)
  const result = scene.render(source)
  assert.equal(result.error, '', file + ': ' + result.error)
  assert.deepEqual(native(source), { ...result, exitCode: 0 })
  assert.ok(result.html.startsWith("<div class='hc-scene'>"))
  assert.doesNotMatch(
    result.html,
    /<(?:script|style|iframe|form|object)\b|data-action=|data-ki=|on(?:load|error|click)=/i,
  )
  count++
}
assert.deepEqual([...needed], [])
const doc = (props) => JSON.stringify({ version: 1, root: 'x', elements: { x: { type: 'Text', props } } })
for (const bad of [
  '{',
  doc({ text: 'ok', href: 'url' }),
  doc({ text: 'a' }).replace('"text":"a"', '"text":"a","text":"a"'),
  doc({ text: 'x'.repeat(1501) }),
  doc({ text: 42 }),
  '{"version":1,"root":"x","elements":{"x":{"type":"Row","children":["x"]}}}',
]) {
  const wasm = scene.render(bad)
  assert.equal(wasm.html, '')
  assert.ok(wasm.error)
  assert.deepEqual(native(bad), { ...wasm, exitCode: 1 })
}
assert.match(scene.render('['.repeat(24577)).error, /24576/)
assert.ok(
  scene.render(doc({ text: '☘ before <img> & after' })).html.includes('☘ before &lt;img&gt; &amp; after'),
)
// The public ABI must never write a partial scene when the destination is too small.
const wasm = new WebAssembly.Instance(module, {}).exports
wasm.__wasm_call_ctors?.()
const bytes = new TextEncoder().encode(doc({ text: 'hi' }))
const input = wasm.blood_alloc(bytes.length, 16)
const output = wasm.blood_alloc(4, 16)
new Uint8Array(wasm.memory.buffer, input, bytes.length).set(bytes)
new Uint8Array(wasm.memory.buffer, output, 4).fill(9)
assert.equal(wasm.render_scene(input, bytes.length, output, 4), 0)
assert.deepEqual([...new Uint8Array(wasm.memory.buffer, output, 4)], [9, 9, 9, 9])
wasm.blood_free(output, 4)
wasm.blood_free(input, bytes.length)
async function fileBytes(path) {
  return Bun.file(`dist/assets/${path}`).bytes()
}
for (const example of ['quote', 'welcome', 'visit', 'week', 'capacity']) {
  const text = await Bun.file(`canvas/examples/${example}.json`).text()
  const html = await standalone(scene, text, fileBytes, true)
  assert.ok(html.includes('data-theme="dark"'))
  assert.ok(html.includes("default-src 'none'"))
  assert.doesNotMatch(html, /<(?:script|link)\b|src="assets\/|url\((?!["']?data:)/i)
  if (example === 'welcome') assert.ok(html.includes('src="data:image/png;base64,iVBOR'))
  if (example === 'visit') assert.match(html, /<button disabled type='button'/)
  if (example === 'week' || example === 'capacity') {
    // A chart may render correctly online but lose its texture when the
    // generator exports a single script-free HTML file without network access.
    assert.match(html, /--hudger-dither:url\("data:image\/svg\+xml,/)
    assert.match(html, /\.h-ink-dither\s*\{[^}]*mask-image:\s*var\(--hudger-dither\)/)
    if (example === 'capacity') assert.match(html, /<i class="h-ink-dither"><\/i>/)
    else assert.match(html, /<polygon [^>]*class="h-ink-dither"/)
  }
  await Bun.write(`out/canvas-${example}.html`, html)
}
const literal = 'assets/clay/map.png'
const textOnly = await standalone(scene, doc({ text: literal }), fileBytes)
assert.ok(textOnly.includes(`>${literal}</p>`))
await assert.rejects(standalone(scene, '{}', fileBytes))
console.log(
  `Verified ${count} Canvas scenes with all ${registry.length} types; native and zero-import Wasm agree on output and diagnostics.`,
)
