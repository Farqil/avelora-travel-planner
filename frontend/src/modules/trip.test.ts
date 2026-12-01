import { describe, expect, it } from 'vitest'
import { allowsPastDeparture, currencyCode, emptyPlan, formatMoney, parseAmount, parseTravelers, validateTrip } from './trip'

const ok = { ...emptyPlan, from: 'A', to: 'B', departDate: '2099-01-01', returnDate: '2099-01-05' }

describe('validateTrip', () => {
  it('accepts a complete round trip', () => expect(validateTrip(ok)).toBe(''))
  it('requires route, travelers and dates', () => {
    expect(validateTrip({ ...ok, from: ' ' })).not.toBe('')
    expect(validateTrip({ ...ok, travelers: '0' })).not.toBe('')
    expect(validateTrip({ ...ok, departDate: '' })).not.toBe('')
  })
  it('rejects a past departure date', () => {
    expect(validateTrip({ ...ok, departDate: '2000-01-01' })).toMatch(/past/)
  })
  it('accepts a past departure for trips that have started or finished', () => {
    const past = { ...ok, departDate: '2000-01-01', returnDate: '2000-01-05' }
    expect(validateTrip(past, { allowPastDeparture: true })).toBe('')
    expect(allowsPastDeparture('ONGOING')).toBe(true)
    expect(allowsPastDeparture('COMPLETED')).toBe(true)
    expect(allowsPastDeparture('UPCOMING')).toBe(false)
  })
  it('requires a valid return date only for round trips', () => {
    expect(validateTrip({ ...ok, returnDate: '' })).not.toBe('')
    expect(validateTrip({ ...ok, returnDate: '2098-12-31' })).not.toBe('')
    expect(validateTrip({ ...ok, tripType: 'one', returnDate: '' })).toBe('')
  })
})

describe('parsing and formatting', () => {
  it('parses amounts', () => {
    expect(parseAmount('12.5')).toBe(12.5)
    expect(parseAmount('-1')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
  })
  it('limits travelers to 1-50', () => {
    expect(parseTravelers('2')).toBe(2)
    expect(parseTravelers('51')).toBe(0)
    expect(parseTravelers('1.9')).toBe(1)
  })
  it('falls back to IDR for invalid currency codes', () => {
    expect(currencyCode('')).toBe('IDR')
    expect(currencyCode('us')).toBe('IDR')
    expect(currencyCode('usd')).toBe('USD')
  })
  it('does not throw on unknown currency', () => {
    expect(() => formatMoney(5, 'ZZZ')).not.toThrow()
  })
})
