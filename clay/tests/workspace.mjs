import { copyFile, mkdir, mkdtemp } from 'node:fs/promises'
import { resolve } from 'node:path'

// Give each suite a private working directory. Test jobs must never appear
// alongside real artwork, or have access to the installed generation client.
export async function workspace() {
  await mkdir('out/tests', { recursive: true })
  const dir = await mkdtemp(resolve('out/tests/clay-'))
  const path = name => resolve(dir, name)
  await mkdir(path('clay/examples'), { recursive: true })
  for (const file of ['clay/style.webp', 'clay/examples/field.json', 'clay/examples/garden.json'])
    await copyFile(file, path(file))
  await copyFile('hudger/assets/clay/plant.png', path('source.png'))
  return { dir, path, file: name => Bun.file(path(name)) }
}
