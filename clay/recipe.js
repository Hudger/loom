// No credentials or provider code. This is the native CLI's pure recipe module.
export function bindRecipe(module) {
  const wasm = new WebAssembly.Instance(module, {}).exports
  wasm.__wasm_call_ctors?.()
  const encoder = new TextEncoder()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const capacity = 65536
  return (data) => {
    const input = encoder.encode(JSON.stringify(data))
    if (!input.length || input.length > 32768) throw Error('Use a recipe up to 32 KiB.')
    const ptr = wasm.blood_alloc(input.length, 16) >>> 0
    let out = 0
    try {
      out = wasm.blood_alloc(capacity, 16) >>> 0
      new Uint8Array(wasm.memory.buffer, ptr, input.length).set(input)
      const length = wasm.preview(ptr, input.length, out, capacity) >>> 0
      if (!length || length > capacity) throw Error('Could not prepare this recipe.')
      const result = JSON.parse(decoder.decode(new Uint8Array(wasm.memory.buffer, out, length)))
      if (result.error) throw Error(result.error)
      return result
    } finally {
      if (out) wasm.blood_free(out, capacity)
      wasm.blood_free(ptr, input.length)
    }
  }
}
