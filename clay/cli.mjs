import { mkdir, lstat, writeFile } from 'node:fs/promises'
import { recipe, artPrompt } from './recipe.js'

export function directory(slug) {
  if (typeof slug !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(slug))
    throw Error('Name the run with a lowercase slug (up to 48 characters).')
  return `out/clay/${slug}`
}

export function request(slug, input) {
  const settings = recipe(input)
  return {
    prompt: artPrompt(settings),
    referenceImages: ['clay/style.webp'],
    action: 'edit',
    quality: 'high',
    size: settings.subjects.length === 9 ? '2048x2048' : '1536x1536',
    outputPath: `${directory(slug)}/source.png`,
  }
}

async function folder(path, create = false) {
  if (create)
    await mkdir(path).catch((error) => {
      if (error.code !== 'EEXIST') throw error
    })
  if (!(await lstat(path)).isDirectory()) throw Error(`${path} must be a local directory, not a link.`)
}

async function readRecipe(path) {
  const file = await lstat(path)
  if (!file.isFile() || file.size > 32768) throw Error('Use a local JSON file up to 32 KiB.')
  return recipe(await Bun.file(path).json())
}

async function main([action, slug, file, ...extra]) {
  const creating = action === 'prepare'
  if (!['prepare', 'finish'].includes(action) || !slug || creating !== Boolean(file) || extra.length)
    throw Error('Usage: bun run clay prepare NAME RECIPE.json | bun run clay finish NAME')
  const dir = directory(slug)
  await folder('out', creating)
  await folder('out/clay', creating)
  if (creating) {
    const settings = await readRecipe(file)
    const job = request(slug, settings)
    if (!(await lstat(job.referenceImages[0])).isFile()) throw Error('Missing clay style reference')
    await mkdir(dir)
    await writeFile(`${dir}/recipe.json`, JSON.stringify(settings, null, 2) + '\n', { flag: 'wx' })
    console.log(JSON.stringify(job))
    return
  }
  await folder(dir)
  const settings = await readRecipe(`${dir}/recipe.json`)
  const source = `${dir}/source.png`
  if (!(await lstat(source)).isFile()) throw Error('Expected source.png from generate_image.')
  const child = Bun.spawn(
    [
      'python3',
      '-B',
      'clay/finish.py',
      source,
      `${dir}/assets`,
      '--grid',
      String(Math.sqrt(settings.subjects.length)),
      '--size',
      String(settings.size),
      '--background',
      settings.background,
      '--motion',
      settings.motion,
      '--matte',
      '#FF0088',
    ],
    { stdout: 'inherit', stderr: 'inherit' },
  )
  process.exitCode = await child.exited
}

if (import.meta.main) {
  try {
    await main(Bun.argv.slice(2))
  } catch (error) {
    console.error(`Clay: ${error.message}`)
    process.exitCode = 1
  }
}
