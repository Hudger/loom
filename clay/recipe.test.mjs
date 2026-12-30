import { expect, test } from 'bun:test'
import { directory, request } from './cli.mjs'
import { recipe, artPrompt, style } from './recipe.js'

test('one locked style and reference across single art and contact sheets', async () => {
  for (const example of ['field', 'garden']) {
    const data = await Bun.file(`clay/examples/${example}.json`).json()
    const job = request('walk', data)
    expect(job.prompt).toContain(style)
    expect(job.prompt).toContain('#FF0088')
    expect(job.referenceImages).toEqual(['clay/style.webp'])
    expect(job.outputPath).toBe('out/clay/walk/source.png')
    expect(Object.keys(job).sort()).toEqual([
      'action',
      'outputPath',
      'prompt',
      'quality',
      'referenceImages',
      'size',
    ])
    expect(job.prompt).toContain(example === 'garden' ? 'miniature diorama' : 'Row 2, column 2')
  }
  const sheet = Array.from({ length: 9 }, (_, i) => `sample ${i}`)
  const input = { subjects: sheet }
  expect(artPrompt(input)).toContain('Row 3, column 3 (from top left), center 83%,83%: sample 8.')
  expect(request('tiles', input).size).toBe('2048x2048')
})

test('finishing is local: no change to generated image if motion or background changes', () => {
  const inputs = { subjects: ['plum mailbox'] }
  expect(recipe(inputs)).toEqual({
    ...inputs,
    kind: 'icon',
    motion: 'float',
    background: 'transparent',
    size: 512,
  })
  expect(artPrompt(inputs)).toBe(artPrompt({ ...inputs, motion: 'none', background: '#ffeaCA', size: 64 }))
})

test('reject bad requests before spending quota or touching the destination', () => {
  for (const id of ['../escape', '', 'UP', 'walk/one', '.', 'a'.repeat(49), undefined])
    expect(() => directory(id)).toThrow()
  const subjects = ['one']
  for (const input of [
    null,
    {},
    { subjects: [] },
    { subjects: ['', ''] },
    { subjects: [' '] },
    { subjects: ['a\nb'] },
    { subjects: ['a'.repeat(361)] },
    { subjects, size: '512' },
    { subjects, motion: 'other' },
    { subjects, background: '#AAA' },
    { subjects, kind: 'other' },
    { subjects: Array(4).fill('a'), kind: 'art' },
    { subjects, outputPath: 'dest.png' },
    { subjects, referenceImages: ['unknown'] },
    { subjects, auth: 'unknown' },
  ])
    expect(() => request('walk', input)).toThrow()
})

test('prepare reserves a fresh run; missing output cannot be reported as success', async () => {
  const run = `trial-${crypto.randomUUID()}`
  const cli = async (...args) => {
    const proc = Bun.spawn(['bun', 'clay/cli.mjs', ...args], { stderr: 'pipe' })
    const [code, out, err] = await Promise.all([
      proc.exited,
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ])
    return { code, out, err }
  }
  const one = await cli('prepare', run, 'clay/examples/garden.json')
  expect(one.code).toBe(0)
  expect(JSON.parse(one.out).outputPath).toBe(`${directory(run)}/source.png`)
  const two = await cli('prepare', run, 'clay/examples/field.json')
  expect(two.code).not.toBe(0)
  expect((await Bun.file(`${directory(run)}/recipe.json`).json()).kind).toBe('art')
  expect((await cli('finish', run)).code).not.toBe(0)
  expect(await Bun.file(`${directory(run)}/assets/01.png`).exists()).toBe(false)
})
