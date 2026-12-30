import { expect, test } from 'bun:test'
import { monthCells, moveDate, timeOptions } from './pickers.js'

test('the six-week Monday grid includes leap day and the adjacent year', () => {
  const jan = monthCells('2027-01-01')
  expect(jan).toHaveLength(42)
  expect(jan[0]).toBe('2026-12-28')
  expect(jan[4]).toBe('2027-01-01')
  expect(jan.at(-1)).toBe('2027-02-07')
  expect(monthCells('2028-02-12')).toContain('2028-02-29')
  expect(monthCells('2100-02-01')).not.toContain('2100-02-29')
  expect(monthCells('9999-12-01').at(-1)).toBe('')
})

test('calendar movement clamps month ends, crosses DST and never wraps the year bounds', () => {
  expect(moveDate('2028-03-31', 0, -1)).toBe('2028-02-29')
  expect(moveDate('2028-02-29', 0, 12)).toBe('2029-02-28')
  expect(moveDate('2027-03-14', 1)).toBe('2027-03-15')
  expect(moveDate('2027-11-07', -7)).toBe('2027-10-31')
  expect(moveDate('0001-01-01', -1)).toBe('')
  expect(moveDate('9999-12-31', 0, 1)).toBe('')
})

test('wall-clock slots follow min, step, inclusive max and dated versus recurring closures', () => {
  const blocked = new Set(['12:00', '2027-01-07T11:45'])
  const options = (day, military) => timeOptions('11:45', '12:16', 15, day, blocked, military)
  const first = options('2027-01-07', false)
  expect(first.map(slot => slot.title)).toEqual(['11:45 AM', '12:00 PM', '12:15 PM'])
  expect(first.map(slot => slot.busy)).toEqual([true, true, false])
  const next = options('2027-01-08', true)
  expect(next.map(slot => slot.busy)).toEqual([false, true, false])
  expect(next.map(slot => slot.title)).toEqual(first.map(slot => slot.value))
  expect(timeOptions('00:00', '00:00', 30, '', blocked, false)[0].title).toBe('12:00 AM')
  expect(timeOptions('08:00', '17:00', 0, '', blocked, true)).toEqual([])
})
