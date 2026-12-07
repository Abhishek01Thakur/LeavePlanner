import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Avatar } from '@/components/Avatar'
import { ChevronLeftIcon } from '@/components/icons'
import { Badge, EmptyState, SectionCard, StatCard } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { formatDays, groupIntoRuns, out } from '@/lib/leave/calc'
import { PORTION_LABEL } from '@/lib/leave/constants'
import { dayParts, mondayOf, shortRangeLabel } from '@/lib/leave/dates'
import { getPersonDetail } from '@/lib/leave/queries'

type Params = Promise<{ username: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username } = await params
  return { title: username }
}

export default async function PersonPage({ params }: { params: Params }) {
  const { username } = await params
  const user = await requireUser(`/team/${username}`)
  const detail = await getPersonDetail(user, decodeURIComponent(username))
  // Not visible (or doesn't exist): same response either way, no hint that the person exists.
  if (!detail) notFound()

  const { person, entries, annual, leaveYear, today, isSelf } = detail
  const runs = groupIntoRuns(entries)
  const upcoming = runs.filter((r) => r[r.length - 1]!.date >= today)
  const past = runs.filter((r) => r[r.length - 1]!.date < today).reverse()
  const nextStart = upcoming[0]?.[0]?.date ?? today
  const plannerHref = isSelf
    ? `/leave-planner?start=${mondayOf(nextStart)}`
    : `/leave-planner?start=${mondayOf(nextStart)}&people=user:${person.id}`

  const list = (items: typeof runs) => (
    <ul className="divide-y divide-line">
      {items.map((run) => {
        const first = run[0]!
        const last = run[run.length - 1]!
        const total = run.reduce((s, e) => s + out(e.portion), 0)
        const byOther = run.find((e) => e.bookedById && e.bookedById !== person.id)
        return (
          <li key={first.date} className="flex items-center justify-between px-6 py-3.5">
            <div>
              <p className="text-[14px] font-medium text-ink">{shortRangeLabel(first.date, last.date)}</p>
              <p className="text-[12px] text-muted">
                {dayParts(first.date).weekdayShort}
                {run.length > 1 ? `–${dayParts(last.date).weekdayShort}` : ''}
                {byOther?.bookedByName ? ` · booked by ${byOther.bookedByName}` : ''}
              </p>
            </div>
            <span className="flex items-center gap-2 text-[13px] text-ink-2">
              {run.length === 1 && first.portion !== 'full' && <Badge tone="half">{PORTION_LABEL[first.portion]}</Badge>}
              {formatDays(total)} {total === 1 ? 'day' : 'days'}
            </span>
          </li>
        )
      })}
    </ul>
  )

  return (
    <>
      <Link href="/team" className="inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-ink">
        <ChevronLeftIcon width={16} height={16} /> Team
      </Link>
      <header className="mb-8 mt-5 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <Avatar initials={person.initials} tint={isSelf ? 'self' : person.avatarTint} url={person.avatarUrl} size="lg" />
          <div>
            <h1 className="text-[28px] font-semibold tracking-tight text-ink">{person.name}</h1>
            <p className="text-[14px] text-muted">
              {person.jobTitle}
              {person.managerName ? ` · reports to ${person.managerName}` : ''} · {person.username}
            </p>
          </div>
        </div>
        <Link href={plannerHref} className="btn btn-primary px-5 py-3">
          {isSelf ? 'Plan time away' : 'Open in planner'}
        </Link>
      </header>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <StatCard label={`Days taken in ${leaveYear}`} value={formatDays(annual.taken)} unit={annual.taken === 1 ? 'day' : 'days'} />
        <StatCard
          label="Days left"
          value={formatDays(annual.left)}
          tone={annual.left < 0 ? 'warn' : undefined}
          aside={`of ${formatDays(annual.entitlement)} days`}
        />
        <StatCard label="Upcoming" value={String(upcoming.length)} unit={upcoming.length === 1 ? 'period' : 'periods'} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="Upcoming leave">
          {upcoming.length ? list(upcoming) : <EmptyState title="Nothing booked ahead" />}
        </SectionCard>
        <SectionCard title={`Earlier in ${leaveYear}`}>
          {past.length ? list(past) : <EmptyState title="No leave taken yet this year" />}
        </SectionCard>
      </div>
    </>
  )
}
