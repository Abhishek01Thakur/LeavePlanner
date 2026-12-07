import 'server-only'

import type { Where } from 'payload'

import type { AppUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import type { LeaveEntry, Media, User } from '@/payload-types'

import {
  availablePercentByDay,
  bookedInView,
  coverageSummary,
  daysLeft,
  out,
  type CoverageSummary,
  type EntryLite,
} from './calc'
import { DEFAULT_SETTINGS, type AvatarTint, type Portion, type Role } from './constants'
import {
  fromStoredDate,
  leaveYearBounds,
  leaveYearOf,
  monthBounds,
  mondayOf,
  todayYMD,
  workingDays,
  type YMD,
} from './dates'

type ID = number | string
const idOf = (v: unknown): string | null => {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'object') {
    const id = (v as { id?: ID }).id
    return id === undefined ? null : String(id)
  }
  return String(v)
}

/* ------------------------------------------------------------------ settings */

export type Settings = {
  coverageThresholdPercent: number
  defaultAnnualEntitlement: number
  leaveYearStartMonth: number
}

export async function getSettings(user: AppUser): Promise<Settings> {
  const payload = await getPayloadClient()
  const s = await payload.findGlobal({ slug: 'leave-settings', overrideAccess: false, user })
  return {
    coverageThresholdPercent: Number(s?.coverageThresholdPercent ?? DEFAULT_SETTINGS.coverageThresholdPercent),
    defaultAnnualEntitlement: Number(s?.defaultAnnualEntitlement ?? DEFAULT_SETTINGS.defaultAnnualEntitlement),
    leaveYearStartMonth: Number(s?.leaveYearStartMonth ?? DEFAULT_SETTINGS.leaveYearStartMonth),
  }
}

export const appToday = (): YMD => todayYMD(process.env.APP_TIME_ZONE)

/* -------------------------------------------------------------------- people */

export type Person = {
  id: string
  name: string
  username: string
  jobTitle: string
  role: Role
  managerId: string | null
  managerName: string | null
  avatarUrl: string | null
  avatarTint: AvatarTint | null
  initials: string
  annualEntitlement: number | null
}

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')

function toPerson(u: User, names: Map<string, string>): Person {
  const avatar = u.avatar && typeof u.avatar === 'object' ? (u.avatar as Media) : null
  const managerId = idOf(u.manager)
  return {
    id: String(u.id),
    name: u.name,
    username: u.username,
    jobTitle: u.jobTitle ?? '',
    role: (u.role ?? 'member') as Role,
    managerId,
    managerName: managerId ? (names.get(managerId) ?? null) : null,
    avatarUrl: avatar?.url ?? null,
    avatarTint: (u.avatarTint ?? null) as AvatarTint | null,
    initials: initialsOf(u.name),
    annualEntitlement: u.annualEntitlement ?? null,
  }
}

/**
 * Names for user IDs the viewer may not be able to read (their own manager, or whoever booked
 * their leave). Returns only names: a narrow, server-side lookup.
 */
async function namesFor(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  if (!ids.length) return map
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'users',
    where: { id: { in: ids } },
    select: { name: true },
    depth: 0,
    limit: 0,
    pagination: false,
    overrideAccess: true,
  })
  for (const u of res.docs) map.set(String(u.id), u.name)
  return map
}

/**
 * Everyone the viewer may see (self included), active only, in reporting-tree order
 * (each manager followed by the people below them).
 */
export async function getVisiblePeople(user: AppUser): Promise<Person[]> {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'users',
    where: { active: { not_equals: false } },
    depth: 1,
    populate: { users: { name: true }, media: { url: true } },
    select: {
      name: true,
      username: true,
      jobTitle: true,
      role: true,
      manager: true,
      avatar: true,
      avatarTint: true,
      annualEntitlement: true,
    },
    sort: 'id',
    limit: 0,
    pagination: false,
    overrideAccess: false,
    user,
  })
  const users = res.docs as User[]
  const names = new Map<string, string>()
  for (const u of users) {
    names.set(String(u.id), u.name)
    if (u.manager && typeof u.manager === 'object') names.set(String(u.manager.id), u.manager.name)
  }
  const missing = users.map((u) => idOf(u.manager)).filter((id): id is string => !!id && !names.has(id))
  for (const [k, v] of await namesFor([...new Set(missing)])) names.set(k, v)

  const people = users.map((u) => toPerson(u, names))
  return treeOrder(people)
}

function treeOrder(people: Person[]): Person[] {
  const ids = new Set(people.map((p) => p.id))
  const children = new Map<string, Person[]>()
  const roots: Person[] = []
  for (const p of people) {
    if (p.managerId && ids.has(p.managerId)) {
      const list = children.get(p.managerId) ?? []
      list.push(p)
      children.set(p.managerId, list)
    } else roots.push(p)
  }
  const out: Person[] = []
  const seen = new Set<string>()
  const visit = (p: Person) => {
    if (seen.has(p.id)) return
    seen.add(p.id)
    out.push(p)
    for (const c of children.get(p.id) ?? []) visit(c)
  }
  roots.forEach(visit)
  people.forEach(visit) // anything left over (shouldn't happen)
  return out
}

/* ------------------------------------------------------------- people filter */

export type PeopleFilterOption = { value: string; label: string }
export type PeopleFilter =
  | { kind: 'all' }
  | { kind: 'everyone' }
  | { kind: 'direct'; managerId: string }
  | { kind: 'user'; userId: string }

export function peopleFilterOptions(user: AppUser, visible: Person[]): PeopleFilterOption[] {
  if (user.role === 'member') return []
  const options: PeopleFilterOption[] =
    user.role === 'admin' ? [{ value: 'everyone', label: 'Everyone' }] : [{ value: 'all', label: 'All my reports' }]
  const managers = visible.filter((p) => visible.some((q) => q.managerId === p.id))
  for (const m of managers) {
    options.push({
      value: `direct:${m.id}`,
      label: m.id === String(user.id) ? 'My direct reports' : `Direct reports of ${m.name}`,
    })
  }
  return options
}

export function parsePeopleFilter(user: AppUser, param: unknown, visible: Person[]): PeopleFilter {
  const fallback: PeopleFilter = user.role === 'admin' ? { kind: 'everyone' } : { kind: 'all' }
  if (user.role === 'member' || typeof param !== 'string') return fallback
  const has = (id: string) => visible.some((p) => p.id === id)
  if (param === 'all' || param === 'everyone') return fallback
  const [kind, id] = param.split(':')
  if (kind === 'direct' && id && has(id)) return { kind: 'direct', managerId: id }
  if (kind === 'user' && id && has(id)) return { kind: 'user', userId: id }
  return fallback
}

export const filterToParam = (f: PeopleFilter): string =>
  f.kind === 'direct' ? `direct:${f.managerId}` : f.kind === 'user' ? `user:${f.userId}` : f.kind

/** People shown under the team section for a filter (never includes the viewer) + the coverage group. */
export function applyPeopleFilter(user: AppUser, visible: Person[], filter: PeopleFilter) {
  const me = String(user.id)
  if (user.role === 'member') return { team: [] as Person[], group: [] as string[] }
  let team: Person[]
  let group: string[]
  switch (filter.kind) {
    case 'direct': {
      const lead = visible.find((p) => p.id === filter.managerId)
      const reports = visible.filter((p) => p.managerId === filter.managerId)
      team = [...(lead && lead.id !== me ? [lead] : []), ...reports.filter((p) => p.id !== me)]
      group = [filter.managerId, ...reports.map((p) => p.id)]
      break
    }
    case 'user':
      team = visible.filter((p) => p.id === filter.userId && p.id !== me)
      group = team.map((p) => p.id)
      break
    default:
      team = visible.filter((p) => p.id !== me)
      group = visible.map((p) => p.id)
  }
  return { team, group: [...new Set(group)] }
}

/* ------------------------------------------------------------------- entries */

export type EntryView = EntryLite & { id: string; bookedById: string | null; bookedByName: string | null }

async function findEntries(user: AppUser, where: Where): Promise<LeaveEntry[]> {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'leave-entries',
    where,
    depth: 0,
    sort: 'date',
    limit: 0,
    pagination: false,
    overrideAccess: false,
    user,
  })
  return res.docs
}

const dateRange = (from: YMD, to: YMD): Where => ({
  and: [
    { date: { greater_than_equal: `${from}T00:00:00.000Z` } },
    { date: { less_than_equal: `${to}T23:59:59.999Z` } },
  ],
})

async function toEntryViews(docs: LeaveEntry[], known: Map<string, string>): Promise<EntryView[]> {
  const unknown = [
    ...new Set(docs.map((d) => idOf(d.bookedBy)).filter((id): id is string => !!id && !known.has(id))),
  ]
  const extra = await namesFor(unknown)
  return docs.map((d) => {
    const bookedById = idOf(d.bookedBy)
    return {
      id: String(d.id),
      userId: idOf(d.user)!,
      date: fromStoredDate(d.date),
      portion: d.portion as Portion,
      bookedById,
      bookedByName: bookedById ? (known.get(bookedById) ?? extra.get(bookedById) ?? null) : null,
    }
  })
}

export async function getEntriesFor(user: AppUser, userIds: string[], from: YMD, to: YMD, known = new Map<string, string>()) {
  if (!userIds.length) return []
  const docs = await findEntries(user, { and: [{ user: { in: userIds } }, dateRange(from, to)] })
  return toEntryViews(docs, known)
}

/** Days taken per person in a leave year. */
async function takenInLeaveYear(
  user: AppUser,
  userIds: string[],
  leaveYear: number,
  startMonth: number,
): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (!userIds.length) return map
  // By date range rather than the stored `leaveYear`, so a changed start month applies at once.
  const { from, to } = leaveYearBounds(leaveYear, startMonth)
  const docs = await findEntries(user, { and: [{ user: { in: userIds } }, dateRange(from, to)] })
  for (const d of docs) {
    const id = idOf(d.user)!
    map.set(id, (map.get(id) ?? 0) + Number(d.days ?? 0))
  }
  return map
}

const entitlementOf = (p: Person | undefined, s: Settings) => p?.annualEntitlement ?? s.defaultAnnualEntitlement

/* ------------------------------------------------------------------- planner */

export type PlannerData = {
  me: Person
  role: Role
  days: YMD[]
  start: YMD
  today: YMD
  team: (Person & { viaManager: string | null })[]
  entries: EntryView[]
  filter: PeopleFilter
  filterOptions: PeopleFilterOption[]
  annual: { entitlement: number; taken: number; left: number; leaveYear: number }
  bookedInView: number
  coverage: (CoverageSummary & { byDay: Record<YMD, number>; threshold: number; groupSize: number }) | null
  preferredMarkMode: Portion
}

export async function getPlannerData({
  user,
  start,
  people,
}: {
  user: AppUser
  start: YMD
  people?: unknown
}): Promise<PlannerData> {
  const [settings, visible] = await Promise.all([getSettings(user), getVisiblePeople(user)])
  const meId = String(user.id)
  const me = visible.find((p) => p.id === meId)!
  const days = workingDays(start)
  const filter = parsePeopleFilter(user, people, visible)
  const { team, group } = applyPeopleFilter(user, visible, filter)

  const known = new Map(visible.map((p) => [p.id, p.name]))
  const shownIds = [meId, ...team.map((p) => p.id)]
  const entryIds = [...new Set([...shownIds, ...group])]

  const leaveYear = leaveYearOf(start, settings.leaveYearStartMonth)
  const [entries, taken] = await Promise.all([
    getEntriesFor(user, entryIds, days[0]!, days[days.length - 1]!, known),
    takenInLeaveYear(user, [meId], leaveYear, settings.leaveYearStartMonth),
  ])

  const entitlement = entitlementOf(me, settings)
  const takenMe = taken.get(meId) ?? 0

  let coverage: PlannerData['coverage'] = null
  if (user.role !== 'member' && group.length) {
    const byDay = availablePercentByDay(group, entries, days)
    coverage = {
      ...coverageSummary(byDay, settings.coverageThresholdPercent),
      byDay,
      threshold: settings.coverageThresholdPercent,
      groupSize: group.length,
    }
  }

  return {
    me,
    role: user.role as Role,
    days,
    start,
    today: appToday(),
    team: team.map((p) => ({
      ...p,
      viaManager: p.managerId && p.managerId !== meId && user.role === 'manager' ? p.managerName : null,
    })),
    entries: entries.filter((e) => shownIds.includes(e.userId)),
    filter,
    filterOptions: peopleFilterOptions(user, visible),
    annual: { entitlement, taken: takenMe, left: daysLeft(entitlement, takenMe), leaveYear },
    bookedInView: bookedInView(entries, meId, days),
    coverage,
    preferredMarkMode: (user.preferredMarkMode ?? 'full') as Portion,
  }
}

/* ------------------------------------------------------------------ overview */

export async function getOverviewData(user: AppUser) {
  const [settings, visible] = await Promise.all([getSettings(user), getVisiblePeople(user)])
  const meId = String(user.id)
  const me = visible.find((p) => p.id === meId)!
  const today = appToday()
  const week = workingDays(mondayOf(today), 5)
  const leaveYear = leaveYearOf(today, settings.leaveYearStartMonth)
  const known = new Map(visible.map((p) => [p.id, p.name]))
  const isLead = user.role !== 'member'
  const ids = isLead ? visible.map((p) => p.id) : [meId]

  const yearBounds = leaveYearBounds(leaveYear, settings.leaveYearStartMonth)
  const month = monthBounds(today)
  const [taken, upcomingDocs, weekEntries, monthEntries] = await Promise.all([
    takenInLeaveYear(user, [meId], leaveYear, settings.leaveYearStartMonth),
    findEntries(user, { and: [{ user: { equals: meId } }, { date: { greater_than_equal: `${today}T00:00:00.000Z` } }] }),
    getEntriesFor(user, ids, week[0]!, week[4]!, known),
    getEntriesFor(user, [meId], month.from, month.to, known),
  ])
  const upcoming = await toEntryViews(upcomingDocs.slice(0, 5), known)
  const bookedThisMonth = monthEntries.reduce((s, e) => s + out(e.portion), 0)

  const entitlement = entitlementOf(me, settings)
  const takenMe = taken.get(meId) ?? 0
  const peopleById = new Map(visible.map((p) => [p.id, p]))

  const others = weekEntries.filter((e) => e.userId !== meId)
  const outToday = others.filter((e) => e.date === today).map((e) => ({ person: peopleById.get(e.userId)!, portion: e.portion }))
  const outThisWeek = week.map((d) => ({
    date: d,
    // Everyone in the coverage group, the viewer included, so counts match the % bars.
    people: weekEntries.filter((e) => e.date === d).map((e) => ({ person: peopleById.get(e.userId)!, portion: e.portion })),
  }))

  const coverageByDay = isLead ? availablePercentByDay(ids, weekEntries, week) : null
  const coverage = coverageByDay ? coverageSummary(coverageByDay, settings.coverageThresholdPercent) : null

  return {
    me,
    role: user.role as Role,
    today,
    week,
    leaveYear,
    yearBounds,
    annual: { entitlement, taken: takenMe, left: daysLeft(entitlement, takenMe) },
    upcoming,
    nextLeave: upcoming[0] ?? null,
    bookedThisMonth,
    outToday,
    outThisWeek,
    coverage: coverage && coverageByDay ? { ...coverage, byDay: coverageByDay, threshold: settings.coverageThresholdPercent } : null,
    teamSize: ids.length,
  }
}

/* ---------------------------------------------------------------------- team */

export type TeamRow = Person & { daysTaken: number; nextLeave: EntryView | null; outToday: Portion | null; depth: number }

export async function getTeamData(user: AppUser) {
  const [settings, visible] = await Promise.all([getSettings(user), getVisiblePeople(user)])
  const meId = String(user.id)
  const today = appToday()
  const leaveYear = leaveYearOf(today, settings.leaveYearStartMonth)
  const ids = visible.map((p) => p.id)
  const known = new Map(visible.map((p) => [p.id, p.name]))

  const [taken, futureDocs] = await Promise.all([
    takenInLeaveYear(user, ids, leaveYear, settings.leaveYearStartMonth),
    findEntries(user, { and: [{ user: { in: ids } }, { date: { greater_than_equal: `${today}T00:00:00.000Z` } }] }),
  ])
  const future = await toEntryViews(futureDocs, known)
  const next = new Map<string, EntryView>()
  for (const e of future) if (!next.has(e.userId)) next.set(e.userId, e)

  const depthOf = (p: Person): number => {
    let d = 0
    let cur: Person | undefined = p
    const seen = new Set<string>()
    while (cur?.managerId && !seen.has(cur.id)) {
      seen.add(cur.id)
      const parent = visible.find((q) => q.id === cur!.managerId)
      if (!parent) break
      d++
      cur = parent
    }
    return d
  }

  const rows: TeamRow[] = visible.map((p) => {
    const n = next.get(p.id) ?? null
    return {
      ...p,
      daysTaken: taken.get(p.id) ?? 0,
      nextLeave: n,
      outToday: n && n.date === today ? n.portion : null,
      depth: depthOf(p),
    }
  })

  const me = visible.find((p) => p.id === meId)!
  return { me, role: user.role as Role, rows, today, leaveYear, managers: visible.filter((p) => visible.some((q) => q.managerId === p.id)) }
}

/** One visible person by username, with this leave year's entries. Null when not visible. */
export async function getPersonDetail(user: AppUser, username: string) {
  const [settings, visible] = await Promise.all([getSettings(user), getVisiblePeople(user)])
  const person = visible.find((p) => p.username === username.toLowerCase())
  if (!person) return null
  const today = appToday()
  const leaveYear = leaveYearOf(today, settings.leaveYearStartMonth)
  const bounds = leaveYearBounds(leaveYear, settings.leaveYearStartMonth)
  const known = new Map(visible.map((p) => [p.id, p.name]))
  const entries = await getEntriesFor(user, [person.id], bounds.from, bounds.to, known)
  const taken = entries.reduce((s, e) => s + (e.portion === 'full' ? 1 : 0.5), 0)
  const entitlement = entitlementOf(person, settings)
  return {
    person,
    isSelf: person.id === String(user.id),
    entries,
    leaveYear,
    bounds,
    today,
    annual: { entitlement, taken, left: daysLeft(entitlement, taken) },
  }
}
