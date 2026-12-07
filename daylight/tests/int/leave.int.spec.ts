import { describe, expect, it } from 'vitest'

import {
  availablePercentByDay,
  bookedInView,
  coverageSummary,
  daysTaken,
  groupIntoRuns,
  isGoodDay,
  mergePortions,
  nextPortion,
  type EntryLite,
} from '@/lib/leave/calc'
import {
  addDays,
  isValidYMD,
  leaveYearBounds,
  leaveYearOf,
  mondayOf,
  monthBounds,
  parseStart,
  rangeLabel,
  shortRangeLabel,
  workingDays,
} from '@/lib/leave/dates'

// Seed data from the design (spec 4.2), plus Sam (Priya's report) in Alex's tree.
const design: EntryLite[] = [
  { userId: 'alex', date: '2025-03-11', portion: 'full' },
  { userId: 'alex', date: '2025-03-12', portion: 'full' },
  { userId: 'alex', date: '2025-03-13', portion: 'pm' },
  { userId: 'alex', date: '2025-03-18', portion: 'full' },
  { userId: 'maya', date: '2025-03-11', portion: 'full' },
  { userId: 'maya', date: '2025-03-12', portion: 'full' },
  { userId: 'ethan', date: '2025-03-14', portion: 'pm' },
  { userId: 'ethan', date: '2025-03-17', portion: 'full' },
  { userId: 'priya', date: '2025-03-19', portion: 'full' },
  { userId: 'priya', date: '2025-03-20', portion: 'full' },
  { userId: 'priya', date: '2025-03-21', portion: 'full' },
  { userId: 'leo', date: '2025-03-10', portion: 'am' },
]
const group = ['alex', 'maya', 'ethan', 'priya', 'leo', 'sam']

describe('dates', () => {
  it('finds the Monday of a week', () => {
    expect(mondayOf('2025-03-13')).toBe('2025-03-10')
    expect(mondayOf('2025-03-16')).toBe('2025-03-10') // Sunday
    expect(mondayOf('2025-03-10')).toBe('2025-03-10')
  })

  it('parses ?start= and falls back to this week', () => {
    expect(parseStart('2025-03-12', '2026-12-07')).toBe('2025-03-10')
    expect(parseStart('nope', '2026-12-09')).toBe('2026-12-07')
    expect(parseStart('2025-02-30', '2026-12-09')).toBe('2026-12-07')
    expect(parseStart(undefined, '2026-12-09')).toBe('2026-12-07')
  })

  it('lists 10 working days', () => {
    const days = workingDays('2025-03-10')
    expect(days).toHaveLength(10)
    expect(days[0]).toBe('2025-03-10')
    expect(days[4]).toBe('2025-03-14')
    expect(days[5]).toBe('2025-03-17')
    expect(days[9]).toBe('2025-03-21')
  })

  it('labels ranges across months and years', () => {
    expect(rangeLabel('2025-03-10', '2025-03-21')).toBe('March 10 – 21, 2025')
    expect(rangeLabel('2025-03-24', '2025-04-04')).toBe('March 24 – April 4, 2025')
    expect(rangeLabel('2025-12-29', '2026-01-09')).toBe('December 29, 2025 – January 9, 2026')
    expect(shortRangeLabel('2025-03-10', '2025-03-21')).toBe('Mar 10–21')
    expect(shortRangeLabel('2025-03-24', '2025-04-04')).toBe('Mar 24–Apr 4')
  })

  it('handles leave years and months', () => {
    expect(leaveYearOf('2025-03-10', 1)).toBe(2025)
    expect(leaveYearOf('2025-03-10', 4)).toBe(2024)
    expect(leaveYearBounds(2025, 4)).toEqual({ from: '2025-04-01', to: '2026-03-31' })
    expect(monthBounds('2024-02-10')).toEqual({ from: '2024-02-01', to: '2024-02-29' })
    expect(monthBounds('2026-12-07')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('validates dates and does arithmetic in UTC', () => {
    expect(isValidYMD('2025-02-29')).toBe(false)
    expect(isValidYMD('2024-02-29')).toBe(true)
    expect(addDays('2025-03-30', 2)).toBe('2025-04-01') // across a DST change in many zones
  })
})

describe('calc', () => {
  const days = workingDays('2025-03-10')

  it('gives 3.5 booked in view for Alex', () => {
    expect(bookedInView(design, 'alex', days)).toBe(3.5)
  })

  it('gives 67% lowest availability and Good at 40%', () => {
    const byDay = availablePercentByDay(group, design, days)
    expect(Math.round(byDay['2025-03-11']!)).toBe(67)
    const summary = coverageSummary(byDay, 40)
    expect(Math.round(summary.lowestPercent)).toBe(67)
    expect(summary.status).toBe('good')
  })

  it('treats exactly 40% as at risk (strictly more than)', () => {
    expect(isGoodDay(40, 40)).toBe(false)
    expect(isGoodDay(40.1, 40)).toBe(true)
  })

  it('counts days taken in a range', () => {
    const extra: EntryLite[] = [...design, { userId: 'alex', date: '2025-01-20', portion: 'full' }, { userId: 'alex', date: '2025-02-14', portion: 'full' }]
    expect(20 - daysTaken(extra, 'alex', '2025-01-01', '2025-12-31')).toBe(14.5)
  })

  it('applies the click rules', () => {
    expect(nextPortion(null, 'am')).toBe('am')
    expect(nextPortion('am', 'am')).toBeNull()
    expect(nextPortion('am', 'pm')).toBe('full')
    expect(nextPortion('pm', 'full')).toBe('full')
    expect(nextPortion('full', 'am')).toBe('am')
    expect(nextPortion('full', 'full')).toBeNull()
  })

  it('merges AM + PM into Full', () => {
    expect(mergePortions('am', 'pm')).toBe('full')
    expect(mergePortions('pm', 'am')).toBe('full')
    expect(mergePortions('full', 'am')).toBe('am')
  })

  it('groups consecutive working days across weekends', () => {
    const runs = groupIntoRuns([{ date: '2025-03-14' }, { date: '2025-03-17' }, { date: '2025-03-19' }])
    expect(runs.map((r) => r.length)).toEqual([2, 1])
  })
})
