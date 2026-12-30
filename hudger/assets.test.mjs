import { expect, test } from 'bun:test'
import { ditherTile, inlineIcons, islandIcons } from './assets.mjs'

test('islands get a single local mask per registered icon, including icons used after hydration', () => {
  const css = islandIcons(['leaf', 'leaf', 'plus'])
  expect(css.match(/data-wicon=/g)).toHaveLength(2)
  expect(css).toContain('data-wicon="plus"')
  const svg = Buffer.from(css.split('base64,')[1].split('"')[0], 'base64').toString()
  expect(svg).toContain('data-icon="leaf"')
  expect(() => islandIcons(['unknown-glyph'])).toThrow('unknown-glyph')
})

test('the dither mask fades from solid to sparse without clipping the shortest columns', () => {
  const dots = [...ditherTile().matchAll(/M(\d+),(\d+)h1v1h-1z/g)]
  const bands = Array(8).fill(0)
  for (const [, x, y] of dots) {
    expect(+x).toBeLessThan(8)
    expect(+y).toBeLessThan(64)
    bands[Math.floor(+y / 8)]++
  }
  expect(bands[0]).toBeGreaterThan(55)
  expect(bands.at(-1)).toBeLessThan(9)
  for (let i = 1; i < bands.length; i++) expect(bands[i]).toBeLessThan(bands[i - 1])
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
