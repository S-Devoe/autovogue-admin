import { describe, expect, it } from 'vitest'
import { safeNext } from './safe-next'

describe('safeNext keeps only vendor dashboard paths', () => {
  it('keeps a path with a query', () => {
    expect(safeNext('/booking?selectedBookingId=abc&showBookingDetails=true')).toBe('/booking?selectedBookingId=abc&showBookingDetails=true')
    expect(safeNext('  /cars  ')).toBe('/cars')
  })
  it('drops anything that could leave the dashboard', () => {
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'booking', 'javascript:alert(1)', '/a\nb', '/a\tb', '', '   ']) {
      expect(safeNext(bad)).toBeUndefined()
    }
  })
  it('drops non-strings and very long values', () => {
    expect(safeNext(undefined)).toBeUndefined()
    expect(safeNext(42)).toBeUndefined()
    expect(safeNext('/' + 'a'.repeat(500))).toBeUndefined()
  })
})
