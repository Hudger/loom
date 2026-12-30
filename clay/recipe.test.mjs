import { expect, test } from 'bun:test'
import { link, mkdir, symlink } from 'node:fs/promises'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import plugin from './opencode.js'
import { bindRecipe } from './recipe.js'

const bin = './out/hudger-clay'
const preview = bindRecipe(await WebAssembly.compile(await Bun.file('dist/assets/recipe.wasm').bytes()))
const fresh = () => 'test-' + crypto.randomUUID()
const cli = async (...args) => {
  const proc = Bun.spawn([bin, ...args], { stderr: 'pipe' })
  const [code, out, err] = await Promise.all([
    proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text(),
  ])
  return { code, out, err }
}

test('the workshop runs the same recipe as native Blood for single art and contact sheets', async () => {
  for (const id of ['garden', 'field']) {
    const file = `clay/examples/${id}.json`
    const local = await cli('preview', file)
    expect(local.code).toBe(0)
    const page = preview(await Bun.file(file).json())
    expect(JSON.parse(local.out)).toEqual(page)
    expect(page.prompt).toContain('#FF0088')
    expect(page.prompt).toContain(id === 'garden' ? 'miniature diorama' : 'Row 2, column 2')
  }
  expect(() => preview({ subjects: ['a'.repeat(361)] })).toThrow('360')
  expect(() => preview({ subjects: ['one'], outputPath: 'bad.png' })).toThrow('allowed')
})

test('bad runs are rejected; duplicate prepare never touches a source or spends quota', async () => {
  for (const id of ['../escape', '', 'UP', 'walk/one', '.', 'a'.repeat(49)]) {
    const bad = await cli('prepare', id, 'clay/examples/garden.json')
    expect(bad.err).toContain('lowercase')
  }
  const run = fresh()
  const dir = `out/clay/${run}`
  const one = await cli('prepare', run, 'clay/examples/garden.json')
  expect(one.code).toBe(0)
  expect(JSON.parse(one.out)).toMatchObject({
    action: 'edit', outputPath: `${dir}/source.png`, referenceImages: ['clay/style.webp'],
  })
  const two = await cli('prepare', run, 'clay/examples/field.json')
  expect(two.code).not.toBe(0)
  expect((await Bun.file(`${dir}/recipe.json`).json()).kind).toBe('art')
  expect((await cli('finish', run)).code).not.toBe(0)
  expect(await Bun.file(`${dir}/assets/01.png`).exists()).toBe(false)
})

const file = 'hudger/assets/clay/plant.png'
test('offline cutout uses a single no-clobber directory, rejecting links on either side', async () => {
  const dir = `out/clay/${fresh()}`
  await mkdir(dir, { recursive: true })
  const output = `${dir}/cut`
  const results = await Promise.all([cli('cut', file, output), cli('cut', file, output)])
  expect(results.map((r) => r.code).sort()).toEqual([0, 1])
  expect((await Bun.file(`${output}/01.png`).bytes()).slice(1, 4)).toEqual(new TextEncoder().encode('PNG'))
  expect((await Bun.file(`${output}/01.gif`).text()).slice(0, 6)).toBe('GIF89a')
  await symlink(process.cwd() + '/' + file, dir + '/alias.png')
  await symlink(process.cwd() + '/' + output, dir + '/redirect')
  await link(output + '/01.png', dir + '/hard.png')
  expect((await cli('cut', dir + '/hard.png', dir + '/bad')).err).toContain('without hard links')
  expect((await cli('cut', dir + '/alias.png', dir + '/bad')).code).toBe(1)
  expect((await cli('cut', file, dir + '/redirect/bad')).code).toBe(1)
  expect(await Bun.file(output + '/bad/01.png').exists()).toBe(false)
}, 30000)

// Speak the actual two-phase protocol, without a provider, credential or request.
async function roundTrip(mode, job, transform = (response) => response) {
  const proc = spawn(bin, [mode], { stdio: 'pipe' })
  const done = once(proc, 'close')
  const lines = createInterface({ input: proc.stdout })[Symbol.asyncIterator]()
  let err = ''
  proc.stderr.on('data', (part) => { err += part })
  proc.stdin.write(JSON.stringify(job) + '\n')
  const first = await lines.next()
  if (first.done) throw Error(err)
  const sent = JSON.parse(first.value)
  const result = Buffer.from(await Bun.file(file).bytes()).toString('base64')
  const item = { type: 'image_generation_call', status: 'completed', id: 'example', result }
  proc.stdin.end(transform(
    `data: ${JSON.stringify({ type: 'response.output_item.done', item })}\n\n` +
    'data: {"type":"response.completed","response":{"status":"completed","output":[]}}\n\n',
  ))
  const receipt = await lines.next()
  const [status] = await done
  return { status, sent, result: receipt.done ? null : JSON.parse(receipt.value), err }
}

test('native worker normalizes references, decodes a completed stream and publishes the sheet', async () => {
  const name = fresh()
  const { status, sent, result, err } = await roundTrip('generate', {
    name, recipe: { subjects: ['a violet spade'], motion: 'sway', size: 144 },
  })
  expect(err).toBe('')
  expect(status).toBe(0)
  expect(sent.input[0].content[0].text).toContain('a violet spade')
  expect(sent.input[0].content[1].image_url.startsWith('data:image/png;base64,')).toBe(true)
  expect(sent.input[0].content).toHaveLength(2)
  expect(sent.store).toBe(false)
  const dir = `out/clay/${name}`
  expect(result.assets).toEqual([`${dir}/assets/01.png`, `${dir}/assets/01.gif`])
  expect(await Bun.file(result.path).bytes()).toEqual(await Bun.file(file).bytes())
  expect(result.transparent).toBe(true)
  expect(new DataView(await Bun.file(result.assets[0]).arrayBuffer()).getUint32(16)).toBe(144)
  expect((await cli('finish', name)).code).not.toBe(0)
}, 30000)

test('general image mode refuses truncated streams and saves a validated image only on completion', async () => {
  const outputPath = `out/clay/${fresh()}/photo.png`
  const job = { prompt: 'mower', quality: 'low', outputPath }
  const broken = await roundTrip('image', job, (s) => s.slice(0, s.lastIndexOf('data:')))
  expect(broken.status).toBe(1)
  expect(await Bun.file(outputPath).exists()).toBe(false)
  const { result, sent } = await roundTrip('image', job)
  expect(sent.tools[0]).toMatchObject({ quality: 'low', action: 'generate' })
  expect(result.path).toBe(outputPath)
  expect(result.assets).toEqual([])
  expect(await Bun.file(outputPath).bytes()).toEqual(await Bun.file(file).bytes())
}, 15000)

test('the OpenCode adapter rejects different projects and never falls back to key billing', async () => {
  let calls = 0
  const registry = new Map()
  const project = { directory: process.cwd(), id: 'kit' }
  const stop = await plugin.setup({
    location: { project },
    session: { get: async ({ sessionID }) => ({ projectID: sessionID, location: project }) },
    integration: { connection: {
      active: async () => { calls++; return {} },
      resolve: async () => ({ type: 'key' }),
    } },
    tool: { transform(fn) {
      fn({ add: (t) => registry.set(t.name, t) })
      return { dispose: () => registry.clear() }
    } },
  })
  const run = (sessionID) => registry.get('hudger_image').execute(
    { prompt: 'toolbox', outputPath: `out/clay/${fresh()}.png` },
    { sessionID, signal: new AbortController().signal },
  )
  expect(registry.get('hudger_clay').options.permission).toBe('generate_image')
  await expect(run('other')).rejects.toThrow('kit root')
  expect(calls).toBe(0)
  await expect(run('kit')).rejects.toThrow('Connect OpenAI')
  expect(calls).toBe(1)
  await stop()
})

test('cancelling a broker wait releases only that worker, not the serialized lookup', async () => {
  const started = Promise.withResolvers()
  const lookup = Promise.withResolvers()
  const project = { id: 'kit', directory: process.cwd() }
  let run, calls = 0
  const stop = await plugin.setup({
    location: { project },
    session: { get: async () => ({ projectID: project.id, location: project }) },
    integration: { connection: {
      active: async () => ({}),
      resolve: async () => {
        if (++calls > 1) return { type: 'key' }
        started.resolve()
        return lookup.promise
      },
    } },
    tool: { transform(fn) {
      fn({ add(t) { if (t.name === 'hudger_image') run = t.execute } })
      return { dispose() {} }
    } },
  })
  const outputPath = `out/clay/${fresh()}.png`
  const start = (controller = new AbortController()) =>
    run({ outputPath, prompt: 'gloves' }, { sessionID: 'kit', signal: controller.signal })
  try {
    const controller = new AbortController()
    const first = start(controller)
    await started.promise
    await expect(start()).rejects.toThrow('already in progress')
    controller.abort()
    await expect(first).rejects.toThrow('cancelled')
    const next = start()
    lookup.reject(new Error('late broker failure'))
    await expect(next).rejects.toThrow('Connect OpenAI')
    expect(calls).toBe(2)
    expect(await Bun.file(outputPath).exists()).toBe(false)
  } finally {
    lookup.resolve(null)
    await stop()
  }
})
