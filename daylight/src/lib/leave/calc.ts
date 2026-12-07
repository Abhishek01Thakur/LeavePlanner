import { PORTION_DAYS, type Portion } from './constants'
import { addDays, isWeekday, type YMD } from './dates'

export type EntryLite = { userId: string; date: YMD; portion: Portion }

/** Days out for one entry: 1 for Full, 0.5 for AM or PM. */
export const out = (portion: Portion | null | undefined): number => (portion ? PORTION_DAYS[portion] : 0)

/** Σ out(person, d) over the days in view. */
export function bookedInView(entries: EntryLite[], userId: string, days: YMD[]): number {
  const inView = new Set(days)
  return entries
    .filter((e) => e.userId === userId && inView.has(e.date))
    .reduce((sum, e) => sum + out(e.portion), 0)
}

/** Σ days in [from, to]. */
export function daysTaken(entries: EntryLite[], userId: string, from: YMD, to: YMD): number {
  return entries
    .filter((e) => e.userId === userId && e.date >= from && e.date <= to)
    .reduce((sum, e) => sum + out(e.portion), 0)
}

/** Informational balance; may be negative. */
export const daysLeft = (entitlement: number, taken: number): number => entitlement - taken

/** Available % per day for the coverage group: (|T| − Σ out) / |T| × 100. */
export function availablePercentByDay(groupIds: string[], entries: EntryLite[], days: YMD[]): Record<YMD, number> {
  const group = new Set(groupIds)
  const result: Record<YMD, number> = {}
  for (const d of days) {
    if (group.size === 0) {
      result[d] = 100
      continue
    }
    const outCount = entries
      .filter((e) => e.date === d && group.has(e.userId))
      .reduce((sum, e) => sum + out(e.portion), 0)
    result[d] = ((group.size - outCount) / group.size) * 100
  }
  return result
}

/** A day is Good when strictly more than `threshold` % of the group is available. */
export const isGoodDay = (percent: number, threshold: number): boolean => percent > threshold

export type CoverageSummary = {
  status: 'good' | 'at-risk'
  atRiskDays: YMD[]
  lowestPercent: number
}

export function coverageSummary(byDay: Record<YMD, number>, threshold: number): CoverageSummary {
  const entries = Object.entries(byDay)
  const atRiskDays = entries.filter(([, p]) => !isGoodDay(p, threshold)).map(([d]) => d)
  const lowestPercent = entries.length ? Math.min(...entries.map(([, p]) => p)) : 100
  return { status: atRiskDays.length ? 'at-risk' : 'good', atRiskDays, lowestPercent }
}

/**
 * What a click does (spec 8.1), given the cell's current portion and the selected "Mark as" mode.
 * Returns the new portion, or null to remove the entry.
 */
export function nextPortion(existing: Portion | null, mode: Portion): Portion | null {
  if (!existing) return mode
  if (existing === mode) return null
  if (existing === 'full') return mode // split back to a half day
  if (mode === 'full') return 'full'
  return 'full' // AM on a PM day, or PM on an AM day
}

/** Collection-level rule when a second entry arrives for the same person and day: AM + PM = Full. */
export function mergePortions(existing: Portion, incoming: Portion): Portion {
  if ((existing === 'am' && incoming === 'pm') || (existing === 'pm' && incoming === 'am')) return 'full'
  return incoming
}

/** Groups sorted dates into runs of consecutive working days (weekends don't break a run). */
export function groupIntoRuns<T extends { date: YMD }>(items: T[]): T[][] {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date))
  const runs: T[][] = []
  for (const item of sorted) {
    const last = runs[runs.length - 1]
    const prev = last?.[last.length - 1]
    if (prev && nextWorkingDay(prev.date) === item.date) last.push(item)
    else runs.push([item])
  }
  return runs
}

function nextWorkingDay(ymd: YMD): YMD {
  let d = addDays(ymd, 1)
  while (!isWeekday(d)) d = addDays(d, 1)
  return d
}

export const formatDays = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1))
