#!/usr/bin/env node
// Offline stand-in for the OpenAI app-server. Never contacts a provider.
// Copies named api-key.mjs, tools.mjs, missing.mjs etc. select negative cases.
import assert from 'node:assert/strict'
import { createInterface } from 'node:readline'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const mode = basename(process.argv[1], '.mjs')
const send = (data) => process.stdout.write(JSON.stringify(data) + '\n')
const reply = (id, result) => send({ id, result })
const event = (method, params) => send({ method, params })
const threadId = 'test-thread'
const turnId = 'test-turn'
const image = () => readFileSync(new URL('source.png', import.meta.url)).toString('base64')
assert.deepEqual(process.argv.slice(2, 6), ['app-server', '--stdio', '--forced-login-method', 'chatgpt'])
assert.ok(process.argv.includes('shell_tool') && process.argv.includes('hooks'))
assert.equal(process.env.OPENAI_API_KEY, undefined)

for await (const line of createInterface({ input: process.stdin })) {
  const { method, params, id } = JSON.parse(line)
  switch (method) {
    case 'initialize':
      reply(id, {})
      break
    case 'initialized':
      break
    case 'account/read':
      reply(id, { account: { type: mode === 'api-key' ? 'apiKey' : 'chatgpt' } })
      break
    case 'thread/start':
      assert.equal(params.modelProvider, 'openai')
      assert.deepEqual(params.environments, [])
      assert.ok(params.ephemeral && params.sandbox === 'read-only')
      reply(id, { modelProvider: 'openai', sandbox: { type: 'readOnly' }, thread: { id: threadId } })
      break
    case 'mcpServerStatus/list':
      reply(id, { data: mode === 'tools' ? [{ name: 'other', tools: { run: {} } }] : [] })
      break
    case 'turn/start': {
      assert.equal(params.threadId, threadId)
      assert.match(params.input[0].text, /#FF0088/)
      assert.ok(params.input[1].url.startsWith('data:image/png;base64,iVBOR'))
      reply(id, { turn: { id: turnId } })
      const result = mode === 'late' ? '' : mode === 'malformed' ? 'AA!!' : mode === 'not-png' ? 'YWJj' : image()
      const item = { id: 'image', type: 'imageGeneration', status: 'completed', result }
      event('item/completed', { threadId: 'elsewhere', turnId, item: { ...item, result: 'wrong' } })
      if (mode !== 'missing') event('item/completed', { threadId, turnId, item })
      if (mode === 'twice') event('item/completed', { threadId, turnId, item })
      event('turn/completed', { threadId, turn: { id: turnId, status: mode === 'failed' ? 'failed' : 'completed' } })
      break
    }
    case 'thread/images/read':
      assert.deepEqual(params, { threadId, turnId, itemId: 'image', index: 0 })
      reply(id, { result: image() })
      break
    default:
      assert.fail(`Unexpected RPC: ${method}`)
  }
}
