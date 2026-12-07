import type { Metadata } from 'next'
import Link from 'next/link'

import { Avatar } from '@/components/Avatar'
import { ArrowRightIcon, CalendarIcon, ClockIcon, SunIcon } from '@/components/icons'
import { Badge, EmptyState, PageHeader, SectionCard, StatCard } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { formatDays, groupIntoRuns, isGoodDay, out } from '@/lib/leave/calc'
import { PORTION_LABEL, PORTION_LONG } from '@/lib/leave/constants'
import { dayParts, longDayLabel, shortRangeLabel } from '@/lib/leave/dates'
import { getOverviewData } from '@/lib/leave/queries'

export const metadata: Metadata = { title: 'Overview' }

function greeting(): string {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: process.env.APP_TIME_ZONE || undefined }).format(new Date()))
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default async function OverviewPage() {
  const user = await requireUser('/overview')
  const d = await getOverviewData(user)
  const isLead = d.role !== 'member'
  const firstName = d.me.name.split(' ')[0]
  const runs = groupIntoRuns(d.upcoming)
  const next = d.nextLeave

  return (
    <>
      <PageHeader
        crumb="Overview"
        title={`${greeting()}, ${firstName}`}
        subtitle={`Today is ${longDayLabel(d.today)}.`}
        actions={
          <Link href="/leave-planner" className="btn btn-primary px-5 py-3">
            Plan time away <ArrowRightIcon width={18} height={18} />
          </Link>
        }
      />

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <StatCard
          icon={<CalendarIcon />}
          label="Days taken this leave year"
          value={formatDays(d.annual.taken)}
          unit={d.annual.taken === 1 ? 'day' : 'days'}
          aside={
            <span className={d.annual.left < 0 ? 'text-warn' : undefined}>
              {formatDays(d.annual.left)} of {formatDays(d.annual.entitlement)} left
            </span>
          }
        />
        <StatCard
          icon={<ClockIcon />}
          iconTone="orange"
          label="Next leave"
          value={next ? `${dayParts(next.date).weekdayShort} ${dayParts(next.date).day} ${dayParts(next.date).monthShort}` : 'None booked'}
          aside={next ? PORTION_LONG[next.portion] : undefined}
        />
        {isLead && d.coverage ? (
          <StatCard
            icon={<SunIcon />}
            label="Team coverage this week"
            value={d.coverage.status === 'good' ? 'Good' : 'At risk'}
            tone={d.coverage.status === 'good' ? 'good' : 'warn'}
            aside={`Lowest ${Math.round(d.coverage.lowestPercent)}%`}
          />
        ) : (
          <StatCard icon={<SunIcon />} label="Days booked this month" value={formatDays(d.bookedThisMonth)} unit={d.bookedThisMonth === 1 ? 'day' : 'days'} />
        )}
      </div>

      <div className={`grid gap-5 ${isLead ? 'xl:grid-cols-[1fr_1fr]' : ''}`}>
        <SectionCard
          title="Your upcoming leave"
          action={
            <Link href="/leave-planner" className="text-[13px] font-medium text-brand hover:underline">
              Open planner
            </Link>
          }
        >
          {runs.length ? (
            <ul className="divide-y divide-line">
              {runs.map((run) => {
                const first = run[0]!
                const last = run[run.length - 1]!
                const total = run.reduce((s, e) => s + out(e.portion), 0)
                const portions = run.length === 1 && first.portion !== 'full' ? PORTION_LABEL[first.portion] : null
                return (
                  <li key={first.date} className="flex items-center justify-between px-6 py-4">
                    <div className="flex items-center gap-4">
                      <span className="inline-flex size-11 flex-col items-center justify-center rounded-xl bg-brand-soft text-brand">
                        <span className="text-[10px] font-medium uppercase leading-none">{dayParts(first.date).monthShort}</span>
                        <span className="text-[15px] font-semibold leading-tight">{dayParts(first.date).day}</span>
                      </span>
                      <div>
                        <p className="text-[14px] font-medium text-ink">{shortRangeLabel(first.date, last.date)}</p>
                        <p className="text-[12px] text-muted">
                          {dayParts(first.date).weekdayLong}
                          {run.length > 1 ? ` to ${dayParts(last.date).weekdayLong}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="flex items-center gap-2">
                      {portions && <Badge tone="half">{portions}</Badge>}
                      <span className="text-[13px] text-ink-2">
                        {formatDays(total)} {total === 1 ? 'day' : 'days'}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              title="No leave booked yet"
              body="Pick the days you want off in the planner. They’re booked straight away."
              action={
                <Link href="/leave-planner" className="btn btn-primary">
                  Plan time away
                </Link>
              }
            />
          )}
        </SectionCard>

        {isLead && (
          <div className="flex flex-col gap-5">
            <SectionCard title="Out today">
              {d.outToday.length ? (
                <ul className="flex flex-wrap gap-3 px-6 py-5">
                  {d.outToday.map(({ person, portion }) => (
                    <li key={person.id} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2">
                      <Avatar initials={person.initials} tint={person.avatarTint} url={person.avatarUrl} size="sm" />
                      <span className="text-[13px] font-medium text-ink">{person.name}</span>
                      <Badge tone={portion === 'full' ? 'brand' : 'half'}>{PORTION_LABEL[portion]}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-6 py-5 text-[13px] text-muted">Everyone is in today.</p>
              )}
            </SectionCard>

            {d.coverage && (
              <SectionCard
                title="This week"
                action={<span className="text-[12px] text-muted">Good when more than {d.coverage.threshold}% are available</span>}
              >
                <div className="grid grid-cols-5 gap-4 px-6 py-5">
                  {d.week.map((day) => {
                    const pct = d.coverage!.byDay[day] ?? 100
                    const good = isGoodDay(pct, d.coverage!.threshold)
                    const who = d.outThisWeek.find((w) => w.date === day)?.people ?? []
                    const p = dayParts(day)
                    return (
                      <div key={day} className="flex flex-col items-center gap-2">
                        <div
                          className="relative flex h-28 w-full max-w-[56px] items-end overflow-hidden rounded-xl bg-ring-track"
                          role="img"
                          aria-label={`${p.weekdayLong}: ${Math.round(pct)}% available${good ? '' : ', at risk'}`}
                        >
                          <div className={`w-full rounded-xl ${good ? 'bg-good-ring' : 'bg-warn'}`} style={{ height: `${Math.max(4, pct)}%` }} />
                        </div>
                        <span className={`text-[12px] font-semibold ${good ? 'text-ink' : 'text-warn'}`}>{Math.round(pct)}%</span>
                        <span className={`text-[11px] ${day === d.today ? 'font-semibold text-brand' : 'text-muted'}`}>
                          {p.weekdayShort} {p.day}
                        </span>
                        <span className="min-h-4 text-center text-[11px] leading-tight text-muted">
                          {who.length ? `${who.length} out` : ''}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </SectionCard>
            )}
          </div>
        )}
      </div>
    </>
  )
}
