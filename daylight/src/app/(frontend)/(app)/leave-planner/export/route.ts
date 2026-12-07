import { getCurrentUser } from '@/lib/auth'
import { out } from '@/lib/leave/calc'
import { PORTION_LONG } from '@/lib/leave/constants'
import { toCsv } from '@/lib/leave/csv'
import { addDays, dayParts, normaliseYMD, parseStart, workingDays } from '@/lib/leave/dates'
import { appToday, applyPeopleFilter, getEntriesFor, getVisiblePeople, parsePeopleFilter } from '@/lib/leave/queries'

const MAX_RANGE_DAYS = 366

/**
 * GET /leave-planner/export?start=YYYY-MM-DD&end=YYYY-MM-DD&people=…
 * CSV of leave in the range for the people the viewer may see (members: themselves only).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser()
  if (!user) return new Response('Sign in to export leave.', { status: 401 })

  const url = new URL(request.url)
  const start = parseStart(url.searchParams.get('start'), appToday())
  const defaultEnd = workingDays(start).at(-1)!
  const requestedEnd = normaliseYMD(url.searchParams.get('end'))
  const end =
    requestedEnd && requestedEnd >= start && requestedEnd <= addDays(start, MAX_RANGE_DAYS) ? requestedEnd : defaultEnd

  const visible = await getVisiblePeople(user)
  const me = visible.find((p) => p.id === String(user.id))!
  const filter = parsePeopleFilter(user, url.searchParams.get('people'), visible)
  const { team } = applyPeopleFilter(user, visible, filter)
  const people = [me, ...team]
  const byId = new Map(people.map((p) => [p.id, p]))

  const entries = await getEntriesFor(
    user,
    people.map((p) => p.id),
    start,
    end,
    new Map(visible.map((p) => [p.id, p.name])),
  )

  const rows = entries
    .sort((a, b) => a.date.localeCompare(b.date) || byId.get(a.userId)!.name.localeCompare(byId.get(b.userId)!.name))
    .map((e) => {
      const p = byId.get(e.userId)!
      return [
        p.name,
        p.username,
        p.jobTitle,
        p.managerName ?? '',
        e.date,
        dayParts(e.date).weekdayLong,
        PORTION_LONG[e.portion],
        out(e.portion),
        e.bookedByName ?? '',
      ]
    })

  const csv = toCsv(['name', 'username', 'job_title', 'manager', 'date', 'weekday', 'portion', 'days', 'booked_by'], rows)
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="leave-${start}_${end}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
