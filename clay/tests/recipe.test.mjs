import { expect, test } from 'bun:test'
import { copyFile, link, mkdir, symlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { bindRecipe } from '../recipe.js'
import { workspace } from './workspace.mjs'

const work = await workspace()
const bin = resolve('out/hudger-clay')
const wasm = await WebAssembly.compile(await Bun.file('dist/assets/recipe.wasm').bytes())
const preview = bindRecipe(wasm)
const fresh = () => 'test-' + crypto.randomUUID()
const cli = async (...args) => {
  const proc = Bun.spawn([bin, ...args], { cwd: work.dir, env: { HOME: work.dir }, stderr: 'pipe' })
  const [code, out, err] = await Promise.all([
    proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text(),
  ])
  return { code, out, err }
}

test('the workshop runs the same recipe as native Blood for single art and contact sheets', async () => {
  expect(WebAssembly.Module.imports(wasm)).toEqual([])
  for (const id of ['garden', 'field']) {
    const file = `clay/examples/${id}.json`
    const local = await cli('preview', file)
    expect(local.code).toBe(0)
    const page = preview(await work.file(file).json())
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
  expect((await work.file(`${dir}/recipe.json`).json()).kind).toBe('art')
  expect((await cli('finish', run)).code).not.toBe(0)
  expect(await work.file(`${dir}/assets/01.png`).exists()).toBe(false)
})

const file = 'source.png'
test('offline cutout uses a single no-clobber directory, rejecting links on either side', async () => {
  const dir = `out/clay/${fresh()}`
  await mkdir(work.path(dir), { recursive: true })
  const output = `${dir}/cut`
  const results = await Promise.all([cli('cut', file, output), cli('cut', file, output)])
  expect(results.map((r) => r.code).sort()).toEqual([0, 1])
  expect((await work.file(`${output}/01.png`).bytes()).slice(1, 4)).toEqual(new TextEncoder().encode('PNG'))
  expect((await work.file(`${output}/01.gif`).text()).slice(0, 6)).toBe('GIF89a')
  await symlink(work.path(file), work.path(dir + '/alias.png'))
  await symlink(work.path(output), work.path(dir + '/redirect'))
  await link(work.path(output + '/01.png'), work.path(dir + '/hard.png'))
  expect((await cli('cut', dir + '/hard.png', dir + '/bad')).err).toContain('without hard links')
  expect((await cli('cut', dir + '/alias.png', dir + '/bad')).code).toBe(1)
  expect((await cli('cut', file, dir + '/redirect/bad')).code).toBe(1)
  expect(await work.file(output + '/bad/01.png').exists()).toBe(false)
}, 30000)

test('finish recovers a prepared source once without replacing a published sheet', async () => {
  const run = fresh()
  const prepared = await cli('prepare', run, 'clay/examples/garden.json')
  expect(prepared.code).toBe(0)
  const { outputPath } = JSON.parse(prepared.out)
  await copyFile(work.path(file), work.path(outputPath))
  const result = await cli('finish', run)
  expect(result.code, result.err).toBe(0)
  const paths = JSON.parse(result.out)
  expect(paths[0]).toBe(`out/clay/${run}/assets/01.png`)
  const before = await work.file(paths[0]).bytes()
  expect((await cli('finish', run)).code).not.toBe(0)
  expect(await work.file(paths[0]).bytes()).toEqual(before)
  expect(await work.file(outputPath).bytes()).toEqual(await work.file(file).bytes())
}, 30000)
