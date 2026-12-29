import { expect, test } from 'bun:test'
import { inlineIcons } from './assets.mjs'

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
