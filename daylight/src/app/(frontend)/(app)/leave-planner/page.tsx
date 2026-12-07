import type { Metadata } from 'next'
import Link from 'next/link'

import { CoverageRing } from '@/components/CoverageRing'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, DownloadIcon } from '@/components/icons'
import { PageHeader, StatCard } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { formatDays } from '@/lib/leave/calc'
import { addDays, dayParts, mondayOf, parseStart, rangeLabel, shortRangeLabel, VIEW_STEP_DAYS } from '@/lib/leave/dates'
import { appToday, filterToParam, getPlannerData } from '@/lib/leave/queries'

import { GRID_COLS } from './_components/grid'
import { LeaveRow, type CellEntry, type DayCol, type RowPerson } from './_components/LeaveRow'
import { MarkAsControl, MarkModeProvider } from './_components/MarkMode'
import { PeopleFilter } from './_components/PeopleFilter'

export const metadata: Metadata = { title: 'Leave planner' }

type Search = Promise<{ start?: string; people?: string }>

export default async function LeavePlannerPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === 'string') as [string, string][])
  const user = await requireUser(`/leave-planner${qs.size ? `?${qs}` : ''}`)

  const today = appToday()
  const start = parseStart(sp.start, today)
  const data = await getPlannerData({ user, start, people: sp.people })
  const isLead = data.role !== 'member'
  const first = data.days[0]!
  const last = data.days[data.days.length - 1]!
  const peopleParam = filterToParam(data.filter)

  const link = (s: string) => {
    const p = new URLSearchParams()
    p.set('start', s)
    if (isLead && sp.people) p.set('people', peopleParam)
    return `/leave-planner?${p}`
  }
  const exportHref = `/leave-planner/export?${new URLSearchParams({ start: first, end: last, ...(isLead ? { people: peopleParam } : {}) })}`

  const days: DayCol[] = data.days.map((d, i) => {
    const p = dayParts(d)
    return { date: d, label: `${p.weekdayLong} ${p.day} ${p.monthName}`, weekStart: i > 0 && p.weekdayShort === 'Mon', today: d === today }
  })

  const entriesByPerson = new Map<string, Record<string, CellEntry>>()
  for (const e of data.entries) {
    const row = entriesByPerson.get(e.userId) ?? {}
    row[e.date] = { portion: e.portion, bookedById: e.bookedById, bookedByName: e.bookedByName }
    entriesByPerson.set(e.userId, row)
  }
  const toRow = (p: (typeof data.team)[number] | typeof data.me, via: string | null = null): RowPerson => ({
    id: p.id,
    name: p.name,
    jobTitle: p.jobTitle,
    initials: p.initials,
    avatarUrl: p.avatarUrl,
    avatarTint: p.avatarTint,
    via,
  })

  const { annual, coverage } = data
  const negative = annual.left < 0
  const shown = 1 + data.team.length

  return (
    <>
      <PageHeader
        crumb="Leave planner"
        title="Plan time away"
        subtitle={isLead ? 'Mark your leave and see when your team is out.' : 'Mark your leave and keep track of your days.'}
        actions={
          <a href={exportHref} className="btn btn-secondary px-5 py-3 font-medium" download>
            <DownloadIcon width={18} height={18} />
            {isLead ? 'Export team leave' : 'Export my leave'}
          </a>
        }
      />

      <div className={`mb-5 grid gap-5 ${isLead ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
        <StatCard
          icon={<CalendarIcon />}
          label="Annual leave"
          value={formatDays(annual.left)}
          unit={Math.abs(annual.left) === 1 ? 'day left' : 'days left'}
          tone={negative ? 'warn' : undefined}
          aside={`of ${formatDays(annual.entitlement)} days`}
        >
          {negative && <p className="mt-1.5 text-[12px] text-warn">Over the {annual.leaveYear} allowance</p>}
        </StatCard>
        <StatCard
          icon={<ClockIcon />}
          iconTone="orange"
          label="Booked in this view"
          value={formatDays(data.bookedInView)}
          unit={data.bookedInView === 1 ? 'day' : 'days'}
          aside={shortRangeLabel(first, last)}
        />
        {isLead && coverage && (
          <section className="card flex min-h-[126px] items-center gap-5 px-6 py-5" aria-label="Team coverage">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-ink-2">Team coverage</p>
              <p className={`mt-2 text-[24px] font-semibold leading-none tracking-tight ${coverage.status === 'good' ? 'text-good' : 'text-warn'}`}>
                {coverage.status === 'good' ? 'Good' : 'At risk'}
              </p>
              <p className="mt-3 text-[12px] text-muted">
                {coverage.status === 'good'
                  ? `More than ${coverage.threshold}% of the team available every day`
                  : `${coverage.atRiskDays.length} ${coverage.atRiskDays.length === 1 ? 'day' : 'days'} at or below ${coverage.threshold}% available`}
              </p>
            </div>
            <CoverageRing percent={coverage.lowestPercent} good={coverage.status === 'good'} />
          </section>
        )}
      </div>

      <MarkModeProvider initial={data.preferredMarkMode}>
        <section className="card overflow-hidden" aria-label="Leave schedule">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-5">
            <div className="flex items-center gap-4">
              <Link href={link(addDays(start, -VIEW_STEP_DAYS))} aria-label="Previous two weeks" className="inline-flex size-10 items-center justify-center rounded-xl border border-line-strong text-ink-2 hover:bg-subtle">
                <ChevronLeftIcon width={18} height={18} />
              </Link>
              <div className="min-w-[200px] text-center">
                <p className="text-[15px] font-semibold text-ink" aria-live="polite">{rangeLabel(first, last)}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  2 working weeks
                  {start !== mondayOf(today) && (
                    <>
                      {' · '}
                      <Link href={link(mondayOf(today))} className="font-medium text-brand hover:underline">
                        This week
                      </Link>
                    </>
                  )}
                </p>
              </div>
              <Link href={link(addDays(start, VIEW_STEP_DAYS))} aria-label="Next two weeks" className="inline-flex size-10 items-center justify-center rounded-xl border border-line-strong text-ink-2 hover:bg-subtle">
                <ChevronRightIcon width={18} height={18} />
              </Link>
              {isLead && data.filterOptions.length > 1 && (
                <div className="ml-4">
                  <PeopleFilter value={peopleParam} options={data.filterOptions} />
                </div>
              )}
            </div>
            <MarkAsControl />
          </div>

          {/* Grid */}
          <div className="overflow-x-auto">
            <div role="grid" aria-label={`Leave, ${rangeLabel(first, last)}`} className="min-w-[960px]">
              <div role="row" className={`${GRID_COLS} sticky top-0 z-10 border-b border-line bg-subtle`}>
                <div role="columnheader" className="flex items-center px-5 py-4 text-[13px] font-medium text-ink-2">
                  Team member
                </div>
                {days.map((d) => {
                  const p = dayParts(d.date)
                  const pct = coverage?.byDay[d.date]
                  const atRisk = coverage ? coverage.atRiskDays.includes(d.date) : false
                  return (
                    <div
                      key={d.date}
                      role="columnheader"
                      aria-label={d.label}
                      title={pct !== undefined ? `${Math.round(pct)}% available` : undefined}
                      className={`relative flex flex-col items-center justify-center border-l py-4 ${d.weekStart ? 'border-line-strong' : 'border-line'}`}
                    >
                      <span className="text-[11px] text-muted">{p.weekdayShort}</span>
                      <span className={`mt-0.5 text-[14px] font-semibold ${d.today ? 'text-brand' : 'text-ink'}`}>{p.day}</span>
                      {atRisk && (
                        <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-warn" aria-label={`At risk: ${Math.round(pct!)}% available`} />
                      )}
                    </div>
                  )
                })}
              </div>

              <LeaveRow rowIndex={0} person={toRow(data.me)} isYou editable days={days} entries={entriesByPerson.get(data.me.id) ?? {}} />

              {isLead ? (
                <>
                  <div role="row" className="border-b border-line bg-subtle px-5 py-3">
                    <span role="rowheader" className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                      Team schedule
                    </span>
                  </div>
                  {data.team.length ? (
                    data.team.map((p, i) => (
                      <LeaveRow
                        key={p.id}
                        rowIndex={i + 1}
                        person={toRow(p, p.viaManager)}
                        isYou={false}
                        editable
                        days={days}
                        entries={entriesByPerson.get(p.id) ?? {}}
                      />
                    ))
                  ) : (
                    <div role="row" className="border-b border-line px-5 py-10 text-center text-[13px] text-muted">
                      <span role="gridcell">No one reports to you yet.</span>
                    </div>
                  )}
                </>
              ) : (
                <div role="row" className="border-b border-line bg-subtle px-5 py-4 text-[13px] text-muted">
                  <span role="gridcell">Your team’s leave is visible to your manager.</span>
                </div>
              )}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-[12px] text-muted">
            <div className="flex flex-wrap items-center gap-5">
              <span className="flex items-center gap-2">
                <span className="h-3 w-5 rounded-[4px] bg-chip-full" aria-hidden /> Full day
              </span>
              <span className="flex items-center gap-2">
                <span className="chip-half h-3 w-5 rounded-[4px]" aria-hidden /> Half day
              </span>
              <span className="flex items-center gap-2">
                <span className="size-3.5 rounded-[4px] border border-dashed border-line-strong" aria-hidden />
                {isLead ? 'Click a row to mark leave' : 'Click your row to mark leave'}
              </span>
              {isLead && (
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-brand" aria-hidden /> Booked by someone else
                </span>
              )}
              {coverage && coverage.atRiskDays.length > 0 && (
                <span className="flex items-center gap-2">
                  <span className="h-[3px] w-5 rounded bg-warn" aria-hidden /> At-risk day
                </span>
              )}
            </div>
            <span>
              Showing {shown} {shown === 1 ? 'team member' : 'team members'}
            </span>
          </div>
        </section>
      </MarkModeProvider>
    </>
  )
}
