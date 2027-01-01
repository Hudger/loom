import { expect, test } from 'bun:test'
import { chartMasks, inlineIcons, islandIcons, withDropdowns } from './assets.mjs'
import { searchable } from './select.js'
import { islandOffset } from './sidebar.js'

test('the phone ink follows measured symbols, including right-to-left layouts', () => {
  const row = [12, 83.5, 155].map(x => ({ x, y: 4, width: 42 }))
  expect(islandOffset([1000, 3, 0, 1], 1050, 1, row)).toBe(-71.5)
  expect(islandOffset([1000, 3, 0, 1], 1050, 1, row.toReversed())).toBe(71.5)
  expect(islandOffset([1000, 3, 2, 0], 2500, 0, row)).toBe(143)
})

test('a stale or mismatched handoff never sends ink across a label or to a different page', () => {
  const row = [12, 110, 208, 61, 159].map((x, i) => ({ x, y: i < 3 ? 4 : 76, width: 42 }))
  const offset = saved => islandOffset(saved, 2000, 1, row)
  expect(offset([1000, 5, 2, 1])).toBe(98)
  for (const saved of [
    null, {}, [1000, 5, 2], [1000, 5, 2, '1'], [1000, 5, 2.5, 1], [1000, 5, -1, 1],
    [499, 5, 2, 1], [2001, 5, 2, 1], [1000, 4, 2, 1], [1000, 5, 2, 0], [1000, 5, 4, 1],
  ]) expect(offset(saved)).toBe(0)
  row[2].width = 0
  expect(offset([1000, 5, 2, 1])).toBe(0)
})

test('load dropdown behavior once for real controls, not fragments or code samples', () => {
  const controls = '<select></select><select></select>'
  const sample = '<body><script>const example = "<select>"</script>&lt;select&gt;</body>'
  expect(withDropdowns(controls)).toBe(controls)
  expect(withDropdowns(sample)).toBe(sample)
  expect(withDropdowns(`<body>${controls}</body>`).match(/assets\/select-boot\.js/g)).toHaveLength(1)
})

test('search tracks the live option count, but leaves list boxes and disabled fields alone', () => {
  const field = { options: Array(9), size: 0, multiple: false, matches: () => false }
  expect(searchable(field)).toBe(false)
  field.options.push('Tenth')
  expect(searchable(field)).toBe(true)
  expect(searchable({ ...field, size: 1 })).toBe(true)
  expect(searchable({ ...field, size: 2 })).toBe(false)
  expect(searchable({ ...field, multiple: true })).toBe(false)
  expect(searchable({ ...field, matches: selector => selector === ':disabled' })).toBe(false)
})

test('islands get a single local mask per registered icon, including icons used after hydration', () => {
  const css = islandIcons(['leaf', 'leaf', 'plus'])
  expect(css.match(/data-wicon=/g)).toHaveLength(2)
  expect(css).toContain('data-wicon="plus"')
  const svg = Buffer.from(css.split('base64,')[1].split('"')[0], 'base64').toString()
  expect(svg).toContain('data-icon="leaf"')
  expect(() => islandIcons(['unknown-glyph'])).toThrow('unknown-glyph')
})

test('print screens keep square cells, grow denser toward zero and never stretch with the bar', () => {
  const masks = new Map([...chartMasks().matchAll(/--hudger-(\w+):url\("data:image\/svg\+xml,([^"]+)"\)/g)]
    .map(([, name, data]) => [name, decodeURIComponent(data)]))
  for (const [name, size] of [['dither', 2], ['coarse', 3], ['cluster', 2]]) {
    const svg = masks.get(name)
    expect(svg).not.toContain('viewBox')
    const cells = new Set()
    const depths = []
    for (const [, id, pitch, x, y, w, h, depth, fill] of svg.matchAll(
      /<pattern id="(\w+)" patternUnits="userSpaceOnUse" width="(\d+)" height="\2"><rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"\/><\/pattern><rect y="(\d+)%" width="100%" height="100%" fill="url\(#(\w+)\)"/g,
    )) {
      expect(fill).toBe(id)
      expect([+pitch, +w, +h]).toEqual([4 * size, size, size])
      for (const coord of [+x, +y]) {
        expect(coord % size).toBe(0)
        expect(coord).toBeLessThan(+pitch)
      }
      cells.add(`${x},${y}`)
      depths.push(+depth)
    }
    expect(cells.size).toBe(16)
    expect(depths.sort((a, b) => a - b)).toEqual(Array.from({length: 16}, (_, i) => i * 6))
  }
  expect(masks.get('dither')).not.toBe(masks.get('cluster'))
})

test("Blood's icon markers resolve to real inline drawings with motion, not a runtime sprite", () => {
  const { html, css } = inlineIcons("<i data-ki='tractor' data-size='30' data-style='duotone'></i>")
  expect(html).toContain('data-icon="tractor"')
  expect(html).toContain('data-variant="duotone"')
  expect(html).toContain('width="30"')
  expect(html).toContain('<path')
  expect(css).toContain('ki-tractor')
  expect(css).toContain('prefers-reduced-motion')
  expect(css).not.toContain('.ki-shovel')
})

test('unknown symbols break the build instead of shipping empty actions', () => {
  expect(() => inlineIcons("<i data-ki='no-such-icon' data-size='24' data-style='outline'></i>")).toThrow(
    'no-such-icon',
  )
})
