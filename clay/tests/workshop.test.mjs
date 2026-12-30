import { expect, test } from 'bun:test'
import { chmod, copyFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { checkJob, newJobId, startJob } from '../../showroom/clay_jobs.js'
import { workspace } from './workspace.mjs'

const { dir, file } = await workspace()
const recipe = { subjects: ['A plant'], size: 192, motion: 'sway' }
await Bun.write(`${dir}/request.json`, JSON.stringify(recipe))
async function run(mode, name = `t-${newJobId()}`) {
  const path = resolve(dir, `${mode}.mjs`)
  await copyFile('clay/tests/client.mjs', path)
  await chmod(path, 0o700)
  const proc = Bun.spawn([resolve('out/hudger-clay'), 'make', name, 'request.json'], {
    cwd: dir,
    env: { PATH: process.env.PATH, HOME: resolve(dir), HUDGER_CODEX_BIN: path, OPENAI_API_KEY: 'not-a-key' },
    stderr: 'pipe',
  })
  const [code, out, err] = await Promise.all([proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text()])
  return { name, code, out, err, source: file(`out/clay/${name}/source.png`) }
}

test('standalone: inline or deferred image, exact source, PNG/GIF, no duplicate run', async () => {
  for (const mode of ['inline', 'late']) {
    const result = await run(mode)
    expect(result.code, result.err).toBe(0)
    expect(await result.source.bytes()).toEqual(await Bun.file(`${dir}/source.png`).bytes())
    const receipt = JSON.parse(result.out)
    expect(receipt.requestedSize).toBe('1536x1536')
    expect(receipt.requestedModel).toBe('gpt-image-2.5-sunburst')
    expect(receipt.requestedQuality).toBe('high')
    expect(receipt.transparent).toBe(true)
    const [png, gif] = receipt.assets
    expect((await file(png).bytes()).slice(16, 20)).toEqual(Uint8Array.of(0, 0, 0, 192))
    expect(await file(gif).slice(0, 6).text()).toBe('GIF89a')
    expect((await run(mode, result.name)).err).toContain('already exists')
  }
})

test('standalone: refuse wrong billing, extra tools, missing, multiple and failed images', async () => {
  for (const [mode, expected] of [
    ['api-key', 'Sign in to ChatGPT'], ['tools', 'not isolated'],
    ['missing', 'No completed image'], ['twice', 'No completed image'], ['failed', 'No completed image'],
    ['malformed', 'Invalid image response'], ['not-png', 'PNG'],
  ]) {
    const r = await run(mode)
    expect(r.code).not.toBe(0)
    expect(r.err).toContain(expected)
    expect(await r.source.exists()).toBe(false)
  }
})

test('workshop: one explicit start, resume by status, restricted peer and file access', async () => {
  // Use an isolated directory without a worker or client. Only replay an
  // existing reservation. These tests cannot submit a real generation job.
  const id = newJobId()
  const job = `${dir}/out/clay-jobs/${id}`
  const run = `${dir}/out/clay/web-${id}`
  await mkdir(job, { recursive: true })
  await Bun.write(`${job}/owner.json`, JSON.stringify({ peer: '127.0.0.1', until: 1 }))
  await Bun.write(`${job}/recipe.json`, JSON.stringify(recipe))
  const tmp = Bun.listen({ hostname: '127.0.0.1', port: 0, socket: { data() {} } })
  const port = tmp.port
  tmp.stop(true)
  const host = `127.0.0.1:${port}`
  const origin = `http://${host}`
  const proc = Bun.spawn([resolve('out/hudger-clay-server')], {
    cwd: dir, stderr: 'pipe',
    env: { HUDGER_API_PORT: String(port), HUDGER_PREVIEW_PORT: String(port), HUDGER_CLAY_HOST: '127.0.0.1', HUDGER_CLAY_PEERS: '100.64.0.1' },
  })
  const calls = []
  const send = (url, opts = {}, headers = {}) => {
    calls.push(url)
    return fetch(origin + url, { ...opts, headers: { Origin: origin, 'X-Hudger-Peer': '127.0.0.1', ...opts.headers, ...headers } })
  }
  try {
    const ready = await proc.stderr.getReader().read()
    expect(new TextDecoder().decode(ready.value)).toContain(`listening on ${host}`)
    const state = await startJob(id, recipe, send)
    expect(state.state.message).toContain('timed out')
    expect(calls).toEqual(['/api/clay/start'])
    const opts = { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hudger-Clay': '1' }, body: JSON.stringify({ id }) }
    const status = '/api/clay/status'
    expect((await send(status, opts, { Origin: 'https://other.example' })).status).toBe(403)
    expect((await send(status, opts, { 'X-Hudger-Clay': '' })).status).toBe(403)
    expect((await send(status, opts, { 'X-Hudger-Peer': '100.64.0.1' })).status).toBe(404)
    expect((await send(status, opts, { 'X-Hudger-Peer': '100.64.0.2' })).status).toBe(403)
    expect((await send(status, { ...opts, body: `{"id":"${id}","id":"${id}"}` })).status).toBe(400)
    expect((await send(status, { ...opts, body: opts.body + '{}' })).status).toBe(400)
    expect((await startJob('../x', recipe, send)).ok).toBe(false)
    expect((await startJob(newJobId(), { subjects: [] }, send)).error.message).toContain('subjects')
    const orphan = newJobId()
    await mkdir(`${dir}/out/clay/web-${orphan}`, { recursive: true })
    expect((await startJob(orphan, recipe, send)).status).toBe(409)
    await mkdir(run, { recursive: true })
    await copyFile(`${dir}/source.png`, `${run}/source.png`)
    await Bun.write(`${job}/failure.json`, JSON.stringify('Saved source only'))
    expect((await checkJob(id, send)).state).toEqual({ state: 'failed', source: true, message: 'Saved source only' })
    await mkdir(`${run}/assets`, { recursive: true })
    await copyFile(`${dir}/source.png`, `${run}/assets/01.png`)
    const done = await checkJob(id, send)
    expect(done.state).toEqual({ state: 'ready', count: 1, loop: true, subjects: recipe.subjects, size: 192 })
    const base = `/api/clay/file/${id}/`
    expect((await send(base + '01.png', {}, { 'X-Hudger-Peer': '100.64.0.1' })).status).toBe(404)
    expect((await send(base + 'recipe.json')).status).toBe(404)
    const png = await send(base + '01.png')
    expect(png.headers.get('Content-Type')).toBe('image/png')
    expect(await png.bytes()).toEqual(await Bun.file(`${dir}/source.png`).bytes())
    expect(calls.filter(p => p === '/api/clay/start')).toHaveLength(4)
  } finally {
    proc.kill()
    await proc.exited
  }
})
