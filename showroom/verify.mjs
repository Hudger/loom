// Run after a fresh build. Check what consumers actually receive, including the rendered source tabs.
import { $ } from 'bun'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { takeoff } from '../loom/masonry.js'
import { componentRoute, composition, matches, moveSaved, normalize, savedRoute, searchRank, starterModule, starterSets } from './component-index.js'

const pages = (await Bun.file('out/sites.txt').text()).trim().split('\n')
assert.equal(new Set(pages).size, pages.length, 'duplicate Studio slug')
const required = new Set()
const scripts = new Map()
const versions = new Map()
let imports
function checkVersion(url) {
  const [path, query] = url.split('?')
  assert.match(query ?? '', /^v=[a-f0-9]{16}$/, `unversioned asset: ${url}`)
  if (versions.has(path)) assert.equal(versions.get(path), query, `conflicting revisions: ${path}`)
  versions.set(path, query)
  required.add(path)
}
const snippets = []
const components = []
const webViews = []
const scenes = new Map()
const webIcons = new Set((await Bun.file('loom_web/icons.txt').text()).trim().split(/\s+/))
const references = ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']
const element = (callback) => ({ element: callback })
for (const slug of ['index', ...pages]) {
  const ids = new Set()
  const refs = new Set()
  const routes = new Set(['overview', savedRoute.slice(1)])
  const navigation = new Set()
  const shortcuts = []
  const flyouts = new Set()
  const islandRoutes = []
  let currentIslandRoute
  let branches = 0
  let group
  const links = []
  const source = await Bun.file(`dist/${slug}.html`).text()
  assert.ok(!source.includes('<i data-ki='), `unresolved icon in ${slug}`)
  const map = source.match(/<script type="importmap">([^<]+)<\/script>/)
  assert.ok(map && map.index < source.indexOf('<script type="module"'), `missing or late import map: ${slug}`)
  const current = JSON.parse(map[1]).imports
  imports ??= current
  assert.deepEqual(current, imports, `inconsistent import map: ${slug}`)
  scripts.set(slug, new Set())
  new HTMLRewriter()
    .on(
      '*',
      element((node) => {
        const id = node.getAttribute('id')
        const icon = node.getAttribute('data-wicon')
        if (icon) assert.ok(webIcons.has(icon), `${slug}: unknown island icon ${icon}`)
        if (id) {
          assert.ok(!ids.has(id), `${slug}: duplicate id ${id}`)
          ids.add(id)
        }
        for (const name of references) {
          const values = node.getAttribute(name)
          if (values) values.split(/\s+/).forEach((target) => refs.add(target))
        }
        for (const attr of ['data-page', 'data-template']) {
          const route = node.getAttribute(attr)
          if (route) routes.add(route)
        }
        for (const attr of ['src', 'href', 'data-bw-src']) {
          const dest = node.getAttribute(attr)
          if (dest?.startsWith('assets/')) {
            checkVersion(dest)
            if (node.tagName === 'script' && attr === 'src') scripts.get(slug).add(dest.split('?')[0])
          }
          if (dest?.match(/^[a-z][a-z0-9-]*\.html(?:[?#]|$)/)) {
            assert.ok(pages.includes(dest.split('.')[0]), `${slug}: missing page ${dest}`)
          }
          if (dest?.startsWith('#') && dest.length > 1) links.push(dest.slice(1))
        }
      }),
    )
    .on(
      '.motion-scene',
      element((node) => scenes.set(node.getAttribute('data-effect'), node.getAttribute('data-duration'))),
    )
    .on(
      'article[data-page]',
      element((node) => {
        group = node.getAttribute('data-page')
      }),
    )
    .on(
      '#rail .h-sidebar-full a',
      element((node) => navigation.add(node.getAttribute('href').slice(1))),
    )
    .on('#rail .h-sidebar-icons a', element(node => {
      assert.ok(node.getAttribute('aria-label')?.trim(), 'unnamed sidebar shortcut')
      shortcuts.push(node.getAttribute('href').slice(1))
    }))
    .on('#rail [popovertarget]', element(node => {
      const id = node.getAttribute('popovertarget')
      assert.ok(node.getAttribute('aria-label')?.trim(), `unnamed group: ${id}`)
      assert.ok(!flyouts.has(id), `ambiguous sidebar group: ${id}`)
      flyouts.add(id)
      refs.add(id)
    }))
    .on('#rail .h-sidebar-branch', element(() => branches++))
    .on('.h-island a', element(node => {
      const route = node.getAttribute('href')
      assert.ok(route?.startsWith('#'), 'the island should open a real showroom page')
      islandRoutes.push(route.slice(1))
      if (node.getAttribute('aria-current') === 'page') {
        assert.equal(currentIslandRoute, undefined, 'duplicate current island destination')
        currentIslandRoute = route
      }
    }))
    .on('section.spec > h2', {
      element() {
        assert.ok(navigation.has(group), `missing component navigation: ${group}`)
        components.push({ group, title: '' })
      },
      text(chunk) {
        components.at(-1).title += chunk.text
      },
    })
    .on(
      'section.spec [data-web-view]',
      element((node) => {
        webViews.push({ name: node.getAttribute('data-web-view'), body: '' })
      }),
    )
    .on('section.spec samp[data-source]', {
      element(node) {
        webViews.at(-1).file = node.getAttribute('data-source')
      },
      text(chunk) {
        webViews.at(-1).body += chunk.text
      },
    })
    .on('section.spec pre code', {
      element() {
        snippets.push('')
      },
      text(chunk) {
        snippets[snippets.length - 1] += chunk.text
      },
    })
    .transform(source)
  if (slug === 'index') {
    assert.ok(flyouts.size > 0, 'missing sidebar flyouts')
    assert.equal(branches, flyouts.size, 'every group needs an accessible compact equivalent')
    assert.deepEqual(shortcuts, [...navigation], 'compact navigation must reach every full route once, in order')
    assert.equal(currentIslandRoute, '#navigation')
    for (const route of islandRoutes) assert.ok(navigation.has(route), `unknown island page: ${route}`)
  }
  for (const id of refs) assert.ok(ids.has(id), `${slug}: missing label or control ${id}`)
  for (const target of links)
    assert.ok(ids.has(target) || (slug === 'index' && routes.has(target)), `${slug}: missing #${target}`)
  if (slug !== 'index') {
    const file = slug === 'fairway-plain' ? 'fairway' : slug
    const original = await Bun.file(`showroom/${file}.blood`).text()
    assert.equal(
      await Bun.file(`dist/assets/${file}.blood`).text(),
      original,
      `stale Blood source for ${slug}`,
    )
    if (source.includes('data-bw-island=')) {
      assert.ok(scripts.get(slug).has('assets/blood-boot.min.js'), `${slug}: missing Blood Web runtime`)
      assert.equal(
        await Bun.file(`dist/assets/${slug}-app.blood`).text(),
        await Bun.file(`apps/${slug}.blood`).text(),
      )
    }
  }
}
// Check the browser imports as well as the visible script tags.
assert.ok(scripts.get('index').has('assets/select-boot.js'), 'missing default dropdown behavior')
for (const [specifier, url] of Object.entries(imports)) {
  assert.ok(url.startsWith(`${specifier}?v=`), `incorrect import target: ${specifier}`)
  checkVersion(url.slice(2))
}
const parseImports = new Bun.Transpiler({ loader: 'js', target: 'browser' })
for (const file of required) {
  const asset = Bun.file(`dist/${file}`)
  assert.ok(asset.size > 0, `missing ${file}`)
  const hash = createHash('sha256').update(await asset.bytes()).digest('hex').slice(0, 16)
  assert.equal(versions.get(file), `v=${hash}`, `stale revision: ${file}`)
  if (file.endsWith('.css')) {
    for (const [, font] of (await asset.text()).matchAll(/url\(([\w-]+\.woff2[^)]*)\)/g))
      checkVersion(`assets/${font}`)
  }
  if (!file.endsWith('.js')) continue
  for (const ref of parseImports.scanImports(await asset.text())) {
    if (ref.path.startsWith('./')) assert.ok(imports[`./assets/${ref.path.slice(2)}`], `unmapped ${ref.path} in ${file}`)
  }
}
for (const wasm of ['loom', 'canvas', 'recipe']) assert.ok(imports[`./assets/${wasm}.wasm`])
for (const name of ['plant', 'calendar', 'truck', 'coins', 'map', 'mail', 'weather', 'tools', 'garden', 'watering-can']) {
  for (const ext of ['png', 'gif']) {
    const path = `assets/clay/${name}.${ext}`
    assert.deepEqual(
      await Bun.file(`dist/${path}`).bytes(),
      await Bun.file(`loom/${path}`).bytes(),
      `missing clay art: ${path}`,
    )
    required.add(path)
  }
}
assert.equal(await Bun.file('dist/assets/recipe.js').text(), await Bun.file('clay/recipe.js').text())
const recipe = await WebAssembly.compile(await Bun.file('dist/assets/recipe.wasm').bytes())
assert.deepEqual(WebAssembly.Module.imports(recipe), [])
required.add('assets/recipe.wasm')
console.log(`Verified ${pages.length + 1} pages and ${required.size} referenced assets.`)
const { instance } = await WebAssembly.instantiate(
  await Bun.file('dist/assets/loom.wasm').arrayBuffer(),
  {},
)
instance.exports.__wasm_call_ctors?.()
assert.equal(instance.exports.care(5, 1, 1, 0), 22400)
assert.equal(instance.exports.care(6, 0, 1, 1), 15200)
const appBytes = await Bun.file('dist/assets/apps.wasm').arrayBuffer()
const app = await WebAssembly.compile(appBytes)
assert.deepEqual(WebAssembly.Module.imports(app), [], 'the interactive bundle must be freestanding')
assert.ok(WebAssembly.Module.exports(app).some(({ name }) => name === 'bw_call'))
const revision = (await Bun.file('runtime/README.md').text()).match(/blood-web\/tree\/([a-f0-9]{40})/)[1]
const sums = (await Bun.file('runtime/SHA256SUMS').text()).trim().split('\n')
for (const line of sums) {
  const [sum, asset] = line.split(/\s+/)
  const bytes = await Bun.file(`dist/assets/${asset}`).arrayBuffer()
  assert.equal(
    new Bun.CryptoHasher('sha256').update(bytes).digest('hex'),
    sum,
    `mismatched runtime: ${asset}`,
  )
}
for (const file of [
  'package.lock',
  'apps/package.blood',
  'wasm/browser/package.blood',
  'loom_web/package.blood',
])
  assert.ok((await Bun.file(file).text()).includes(revision), `unmatched runtime pin in ${file}`)
const web = await Bun.file('dist/fairway.html').text()
const plain = await Bun.file('dist/fairway-plain.html').text()
assert.ok(web.includes('data-bw-island="fairway"') && !scripts.get('fairway').has('assets/fairway.js'))
assert.ok(
  !plain.includes('data-bw-island=') &&
    !scripts.get('fairway-plain').has('assets/blood-boot.min.js') &&
    scripts.get('fairway-plain').has('assets/fairway.js'),
)
for (const match of ['5,000 sq ft', '4 visits at $56 each', '$224', 'Review plan']) {
  assert.ok(web.includes(match) && plain.includes(match), `inconsistent initial quote: ${match}`)
}
console.log(
  `Verified independent render paths, matching prices, pinned runtime and ${appBytes.byteLength}-byte zero-import WebAssembly.`,
)
const wall = {
  lengthFt: 24,
  heightFt: 3,
  faces: 2,
  cap: true,
  wastePct: 10,
  stone: { coverage: 35, priceCents: 42000 },
}
assert.deepEqual(takeoff(instance.exports, wall), {
  face: 72,
  courses: 5,
  tons: 4.6,
  pallets: 4,
  materials: 193200,
  labor: 417600,
  capCents: 33600,
  installed: 644400,
})
assert.equal(takeoff(instance.exports, { ...wall, cap: false, faces: 1 }).installed, 514200)

const decode = (s) =>
  s
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
const examples = snippets.map((s) => decode(s).trim())
assert.ok(examples.length, 'no examples found')
assert.equal(components.length, examples.length, 'each component needs a heading and example')
const routes = new Set()
for (const item of components) {
  item.title = decode(item.title)
  item.route = componentRoute(item.group, item.title)
  assert.ok(!routes.has(item.route), `duplicate component address: ${item.route}`)
  routes.add(item.route)
}
const bundledKit = await Bun.file('dist/assets/loom.css').text()
assert.equal(scenes.size, 6)
for (const [name, token] of scenes) {
  assert.ok(bundledKit.includes(`@keyframes h-${name} {`), `motion missing from kit: ${name}`)
  assert.ok(bundledKit.includes(`--${token}:`), `motion duration missing: ${token}`)
}
assert.ok(routes.has('#charts/metrics-sparklines'))
assert.ok(routes.has('#fields/measurement-with-units'))
assert.ok(matches(normalize('Job fields loom.measure_field'), 'measure field'))
assert.ok(!matches(normalize('Job fields loom.money_field'), 'money address'))
const metric = { title: 'Metrics & sparklines', functions: ['loom.metric'] }
const nested = { title: 'Switcher columns', functions: ['loom.switcher', 'loom.metric'] }
assert.ok(searchRank(metric, 'loom.metric') < searchRank(nested, 'loom.metric'))
assert.ok(searchRank(metric, 'loom.metric()') < searchRank(nested, 'loom.metric()'))
assert.equal(searchRank(metric, 'no such chart'), Infinity)
const saved = { title: 'Open saved components', aliases: ['saved'] }
assert.ok(searchRank(saved, 'saved') < searchRank({ title: 'Remove from saved' }, 'saved'))
const order = ['address', 'phone', 'dates', 'notes']
assert.deepEqual(moveSaved(order, ['address', 'dates'], 'dates', -1), ['dates', 'phone', 'address', 'notes'])
assert.deepEqual(moveSaved(order, order, 'phone', 1), ['address', 'dates', 'phone', 'notes'])
assert.equal(moveSaved(order, order, 'address', -1), order)
assert.equal(moveSaved(order, order, 'missing', 1), order)
assert.equal(composition(['loom.icon("leaf")'], 'invalid'), composition(['loom.icon("leaf")']))
const starterCalls = Object.entries(starterSets).map(([id, list]) => {
  assert.equal(new Set(list).size, list.length, `duplicate bookmark in ${id}`)
  return list.map(route => {
    assert.ok(routes.has(route), `missing ${id} example ${route}`)
    return examples[components.findIndex(item => item.route === route)]
  })
})
await Bun.write('out/components.json', JSON.stringify(components, null, 2))
const plainCalls = examples.filter((expr) => expr.startsWith('loom.'))
const webCalls = examples.filter((expr) => expr.startsWith('apps.'))
assert.equal(examples.length, plainCalls.length + webCalls.length, 'expected a native or Web example')
assert.equal(webCalls.length, webViews.length, 'each Web example needs the actual view')
assert.ok(webCalls.includes('apps.pipeline()') && webCalls.includes('apps.piece(.Counter)'))
for (const view of webViews) {
  const original = await Bun.file(`apps/${view.file}.blood`).text()
  assert.equal(await Bun.file(`dist/assets/${view.file}-app.blood`).text(), original)
  const body = decode(view.body)
  assert.ok(body.includes(`fn ${view.name}(`) && original.includes(body), `stale view: ${view.name}`)
}
assert.equal(
  await Bun.file('dist/assets/sales-model.blood').text(),
  await Bun.file('apps/sales.blood').text(),
)
const dir = (await $`mktemp -d out/consumer.XXXXXXXX`.text()).trim()
await $`mkdir ${dir}/consumer ${dir}/loom`
await $`cp loom/*.blood ${dir}/loom/`
const toolchain = (await Bun.file('workspace.blood').text()).match(/toolchain:\s*"([^"]+)"/)[1]
await Bun.write(
  `${dir}/workspace.blood`,
  `Workspace { members: ["loom", "consumer"], toolchain: "${toolchain}" }\n`,
)
await Bun.write(
  `${dir}/consumer/package.blood`,
  'Package { name: "consumer", deps: [Dep { name: "loom" }] }\n',
)
await $`blood pkg lock --offline`.cwd(dir)
assert.ok(!(await Bun.file(`${dir}/package.lock`).text()).includes('blood-web'), 'core linked the framework')
const checks = plainCalls.map((expr) => `    assert !${expr}.is_empty()`).join('\n')
async function checkSets(web) {
  for (const [i, calls] of starterCalls.entries()) {
    if (calls.some(call => call.startsWith('apps.')) !== web) continue
    const gap = ['Snug', 'Regular', 'Roomy', 'Wide'][i % 4]
    const source = starterModule(composition(calls, gap))
    assert.ok(source.startsWith('namespace starter\n'))
    const parts = calls.map(call => `    assert html.contains(${call})`).join('\n')
    await Bun.write(`${dir}/consumer/main.blood`, `${source.replace('namespace starter', 'namespace consumer')}
pub fn main() {
    let html = components()
    assert html.contains("h-lay-gap-${gap.toLowerCase()}")
${parts}
}
`)
    await $`blood run consumer.main`.cwd(dir)
  }
}
await checkSets(false)
await Bun.write(
  `${dir}/consumer/main.blood`,
  `namespace consumer
${composition(plainCalls)}
pub fn main() {
${checks}
    assert !loom.care_quote().is_empty()
    assert !components().is_empty()
}
`,
)
await $`blood run consumer.main`.cwd(dir)
console.log(
  `Compiled and rendered ${plainCalls.length} catalog snippets, saved composition and the Fairway quote in a plain Blood consumer.`,
)

// Add the framework only after checking the independent, plain consumer.
await $`mkdir ${dir}/apps ${dir}/loom_web`
await $`cp apps/*.blood ${dir}/apps/`
await $`cp loom_web/*.blood ${dir}/loom_web/`
await Bun.write(
  `${dir}/workspace.blood`,
  `Workspace { members: ["loom", "loom_web", "apps", "consumer"], toolchain: "${toolchain}" }\n`,
)
await Bun.write(
  `${dir}/consumer/package.blood`,
  'Package { name: "consumer", deps: [Dep { name: "loom" }, Dep { name: "apps" }] }\n',
)
const webChecks = webCalls.map((expr) => `    assert ${expr}.contains("data-bw-island=")`).join('\n')
await $`blood pkg lock --offline`.cwd(dir)
await checkSets(true)
console.log(`Compiled and rendered ${starterCalls.length} starter sets with all their calls and spacing.`)
await Bun.write(
  `${dir}/consumer/main.blood`,
  `namespace consumer
${composition(examples)}
pub fn main() {
${webChecks}
    let html = components()
    assert html.contains("hudger-piece")
    assert html.contains("h-plot")
    assert html.contains("pipeline")
}
`,
)
await $`blood run consumer.main`.cwd(dir)
console.log(
  `Compiled and rendered ${webCalls.length} Web examples and the mixed ${examples.length}-component selection.`,
)
