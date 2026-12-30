import { initSelects } from './select.js'

// Tiny browser/Bun adapter to the same validator + renderer as native Blood.
// Pass a trusted compiled kit module, never a module supplied by the model.
const inputCap = 24576
const outputCap = 262145 // one status byte followed by up to 256 KiB of UTF-8
const decode = new TextDecoder('utf-8', { fatal: true })
const encode = new TextEncoder()
const failure = (error) => ({ html: '', error })
const owners = new WeakMap()

export function createCanvas(module) {
  const wasm = new WebAssembly.Instance(module, {}).exports
  wasm.__wasm_call_ctors?.()
  const render = (source) => {
    if (typeof source !== 'string') return failure('Expected a JSON string')
    if (source.length > inputCap) return failure(`input exceeds ${inputCap} bytes`)
    if (source.isWellFormed && !source.isWellFormed()) return failure('Invalid Unicode')
    const bytes = encode.encode(source)
    if (!bytes.length) return failure('input is empty')
    if (bytes.length > inputCap) return failure(`input exceeds ${inputCap} bytes`)
    const ptr = wasm.blood_alloc(bytes.length, 16) >>> 0
    let result = 0
    try {
      result = wasm.blood_alloc(outputCap, 16) >>> 0
      new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes)
      const n = wasm.render_scene(ptr, bytes.length, result, outputCap) >>> 0
      if (n < 2 || n > outputCap) return failure('Invalid Canvas result length')
      const out = new Uint8Array(wasm.memory.buffer, result, n)
      const text = decode.decode(out.subarray(1))
      return out[0] === 1 ? { html: text, error: '' } : failure(out[0] === 0 ? text : 'Invalid Canvas result')
    } finally {
      if (result) wasm.blood_free(result, outputCap)
      wasm.blood_free(ptr, bytes.length)
    }
  }
  return {
    render,
    mount(root, onEvent) {
      owners.get(root)?.dispose()
      const controller = new AbortController()
      const stopSelects = initSelects(root)
      let current = null
      const emit = (event) => {
        if (
          !current ||
          current.inert ||
          !current.contains(event.target) ||
          event.target.closest('.hc-scene') !== current
        )
          return
        if (event.type === 'change') {
          const field = event.target.closest('[data-hc-field]')
          if (field && current.contains(field))
            onEvent?.({ type: 'change', id: field.dataset.hcField, value: read(field) })
          return
        }
        const button = event.target.closest('[data-hc-action]')
        if (!button || !current.contains(button)) return
        const values = Object.fromEntries(
          [...current.querySelectorAll('[data-hc-field]')]
            .filter((el) => el.closest('.hc-scene') === current)
            .map((el) => [el.dataset.hcField, read(el)]),
        )
        onEvent?.({ type: 'action', id: button.dataset.hcButton, action: button.dataset.hcAction, values })
      }
      root.addEventListener('click', emit, { signal: controller.signal })
      root.addEventListener('change', emit, { signal: controller.signal })
      const view = {
        update(source) {
          if (controller.signal.aborted) return failure('Canvas is closed')
          const result = render(source)
          if (result.error) {
            if (current) current.inert = true
          } else {
            // The sole HTML sink. Only the bounded, validated Blood result is used.
            root.innerHTML = result.html
            current = root.firstElementChild
            for (const img of current.querySelectorAll('img')) img.loading = 'eager'
          }
          return result
        },
        dispose() {
          controller.abort()
          stopSelects()
          if (current && current.parentNode === root) current.remove()
          if (owners.get(root) === view) owners.delete(root)
          current = null
        },
      }
      owners.set(root, view)
      return view
    },
  }
}

function read(input) {
  return input.type === 'checkbox' ? input.checked : input.value
}

export async function loadCanvas(url = new URL('./canvas.wasm', import.meta.url)) {
  const response = await fetch(url)
  if (!response.ok) throw Error(`Canvas failed to load (${response.status})`)
  return createCanvas(await WebAssembly.compile(await response.arrayBuffer()))
}
