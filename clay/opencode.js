// OpenCode V2's server ABI is JS. It alone resolves OAuth, signs a single
// fixed-destination POST and owns cancellation. The child never sees auth.
import { Plugin } from '@opencode/plugin'
import { Error as ToolError } from '@opencode/plugin/promise/tool'
import { z } from 'zod'
import { spawn } from 'node:child_process'
import { realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { finished } from 'node:stream/promises'

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')
const options = {
  model: z.enum(['gpt-image-2.5-sunburst', 'gpt-image-2.5-flare']).optional(),
  quality: z.enum(['auto', 'low', 'medium', 'high', 'xhigh', 'max']).optional(),
}
const recipe = z.object({
  subjects: z.array(z.string().min(1).max(360)).min(1).max(9),
  kind: z.enum(['icon', 'art']).optional(),
  size: z.number().int().min(64).max(2048).optional(),
  motion: z.enum(['float', 'pop', 'sway', 'none']).optional(),
  background: z.string().max(11).optional(),
}).strict()
const clay = z.object({ name: z.string().max(48), recipe, ...options }).strict()
const image = z.object({
  prompt: z.string().min(1).max(32000), ...options,
  size: z.string().max(9).optional(),
  action: z.enum(['generate', 'edit', 'auto']).optional(),
  referenceImages: z.array(z.string().min(1).max(240)).max(5).optional(),
  outputPath: z.string().min(1).max(240).optional(),
}).strict()
const output = z.object({
  path: z.string(), width: z.number(), height: z.number(), bytes: z.number(),
  transparent: z.boolean(), model: z.string(), quality: z.string(), requestedSize: z.string(),
  action: z.string(), mime: z.literal('image/png'), assets: z.array(z.string()),
})
const quota = 'Uses active ChatGPT subscription quota once. No automatic retries.'
const reconnect = 'Connect OpenAI with ChatGPT in OpenCode. API keys are not used.'
const running = new Set()
const fail = (message) => { throw new ToolError({ message }) }

// The connection broker may still be refreshing a shared session. Release
// this worker on abort, but serialize the actual lookups until they settle.
async function untilAbort(promise, signal) {
  let cancel
  const aborted = new Promise((_, reject) => {
    cancel = () => reject(signal.reason)
    if (signal.aborted) cancel()
    else signal.addEventListener('abort', cancel, { once: true })
  })
  try { return await Promise.race([promise, aborted]) }
  finally { signal.removeEventListener('abort', cancel) }
}

let resolving = Promise.resolve()
async function send(ctx, body, signal) {
  const broker = ctx.integration.connection
  const pending = resolving.then(async () => {
    signal.throwIfAborted()
    const active = await broker.active('openai')
    signal.throwIfAborted()
    return active && await broker.resolve(active)
  })
  resolving = pending.then(() => {}, () => {})
  const auth = await untilAbort(pending, signal).catch(() => fail(reconnect))
  signal.throwIfAborted()
  const id = auth?.metadata?.accountID
  if (auth?.type !== 'oauth' || !Number.isFinite(auth.expires) || auth.expires <= Date.now() ||
      typeof auth.access !== 'string' || !/^[!-~]{1,16384}$/.test(auth.access) ||
      (id !== undefined && (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(id)))) fail(reconnect)

  const response = await fetch('https://chatgpt.com/backend-api/codex/responses', {
    method: 'POST', redirect: 'error', signal, body,
    headers: {
      authorization: 'Bearer ' + auth.access, 'content-type': 'application/json',
      accept: 'text/event-stream', originator: 'opencode',
      ...(id ? { 'chatgpt-account-id': id } : {}),
    },
  })
  if (!response.ok || !response.body ||
      /^(?:text\/html|image\/|application\/octet-stream)/i.test(response.headers.get('content-type') || '')) {
    void response.body?.cancel().catch(() => {})
    if (response.status === 401) fail(reconnect)
    if (response.status === 429) fail('Image quota or rate limit reached. No retry attempted.')
    fail('Image service rejected the request or returned unsupported data (HTTP ' + response.status + ').')
  }
  return response.body
}

// One process keeps checked directories open from preflight through publication.
// Protocol: one job line in, one request line out, raw response to EOF, receipt.
async function worker(ctx, kind, job, signal) {
  const bin = root + '/out/hudger-clay'
  if (await realpath(bin).catch(() => '') !== bin) fail('Build the local worker first: bun run build:clay')
  signal.throwIfAborted()
  const child = spawn(bin, [kind], { cwd: root, env: {}, stdio: 'pipe', signal, killSignal: 'SIGKILL' })
  const stopped = new Promise((resolve) => {
    let failed = false
    child.on('error', () => { failed = true })
    child.once('close', (status) => resolve(failed ? -1 : status))
  })
  let diagnostic = ''
  child.stderr.on('data', (chunk) => {
    if (diagnostic.length < 512) diagnostic += chunk.toString()
  })
  // A validation failure can close stdin before the writer has flushed.
  const drained = finished(child.stdin).catch(() => {})
  const chunks = []
  let bytes = 0
  let requested = false
  try {
    child.stdin.write(JSON.stringify(job) + '\n')
    for await (const chunk of child.stdout) {
      const end = chunk.indexOf(10)
      chunks.push(end === -1 ? chunk : chunk.subarray(0, end))
      bytes += chunk.length
      if (bytes > (requested ? 16384 : 58 * 1024 * 1024)) fail('Invalid worker message.')
      if (end < 0) continue
      if (end !== chunk.length - 1) fail('Unexpected worker output.')
      const line = Buffer.concat(chunks).toString('utf8')
      chunks.length = bytes = 0
      if (requested) {
        if (await stopped !== 0) break
        signal.throwIfAborted()
        return output.parse(JSON.parse(line))
      }
      requested = true
      const stream = await send(ctx, line, signal)
      let received = 0
      for await (const part of stream) {
        received += part.length
        if (received > 96 * 1024 * 1024) fail('Image response too large.')
        if (!child.stdin.write(part)) await once(child.stdin, 'drain', { signal })
      }
      signal.throwIfAborted()
      child.stdin.end()
      await drained
    }
    await stopped
    if (diagnostic.startsWith('Clay: ')) fail(diagnostic.trim().slice(0, 512))
    fail('Clay stopped before returning an image. Check the run before retrying.')
  } finally {
    if (child.exitCode === null && !child.killed) child.kill('SIGKILL')
    await stopped
  }
}

export default Plugin.define({
  id: 'hudger.clay',
  async setup(ctx) {
    const shutdown = new AbortController()
    const execute = (kind) => async (input, context) => {
      const signal = AbortSignal.any([context.signal, shutdown.signal, AbortSignal.timeout(600000)])
      try {
        signal.throwIfAborted()
        const session = await untilAbort(ctx.session.get({ sessionID: context.sessionID }), signal)
        if (session.projectID !== ctx.location.project.id || session.location.directory !== root ||
            ctx.location.project.directory !== root) fail('Run Clay from the Hudger kit root.')
        const job = kind === 'image' && !input.outputPath
          ? { ...input, outputPath: 'out/generated-images/' + crypto.randomUUID() + '.png' } : input
        const key = kind === 'image' ? job.outputPath : 'out/clay/' + job.name + '/source.png'
        signal.throwIfAborted()
        if (running.has(key)) fail('An image is already in progress for that destination.')
        running.add(key)
        try {
          const result = await worker(ctx, kind, job, signal)
          return { output: result }
        } finally { running.delete(key) }
      } catch (error) {
        if (signal.aborted) fail('Clay cancelled or timed out. Check the local run before retrying.')
        if (error instanceof ToolError) throw error
        fail('Clay generation failed. No retry attempted. Check the local run first.')
      }
    }
    const registration = await ctx.tool.transform((editor) => {
      const options = { codemode: true, permission: 'generate_image' }
      editor.add({
        name: 'hudger_clay', options, input: clay, output, execute: execute('generate'),
        description: 'Make original Hudger Clay art with Blood. Supply a fresh lowercase name and a recipe for 1, 4 or 9 subjects. Sends only prompt and style reference. Saves source and finished PNG/GIF assets locally. ' + quota,
      })
      editor.add({
        name: 'hudger_image', options, input: image, output, execute: execute('image'),
        description: 'Generate or edit one PNG with Blood. Sends only prompt and up to five explicit project PNG/JPEG/WebP references. Use a new project-relative .png path. ' + quota,
      })
    })
    return async () => { shutdown.abort(); await registration.dispose() }
  },
})
