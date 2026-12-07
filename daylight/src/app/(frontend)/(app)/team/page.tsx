import type { Metadata } from 'next'
import Link from 'next/link'

import { Avatar } from '@/components/Avatar'
import { ChevronRightIcon, SearchIcon } from '@/components/icons'
import { Badge, EmptyState, PageHeader } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { formatDays } from '@/lib/leave/calc'
import { PORTION_LABEL } from '@/lib/leave/constants'
import { dayParts } from '@/lib/leave/dates'
import { getTeamData, type TeamRow } from '@/lib/leave/queries'

export const metadata: Metadata = { title: 'Team' }

type Search = Promise<{ view?: string; q?: string; manager?: string }>

export default async function TeamPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams
  const user = await requireUser('/team')
  const data = await getTeamData(user)
  const meId = String(user.id)

  if (data.role === 'member') {
    const me = data.rows.find((r) => r.id === meId)!
    return (
      <>
        <PageHeader crumb="Team" title="Your team" subtitle="Who you report to, and your own leave this year." />
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card px-6 py-6">
            <p className="text-[13px] text-muted">Your manager</p>
            <p className="mt-2 text-[18px] font-semibold text-ink">{me.managerName ?? 'No manager set'}</p>
            <p className="mt-3 text-[13px] text-muted">
              Your manager can see your leave and can book leave for you. You can see only your own.
            </p>
          </section>
          <PersonCard row={me} leaveYear={data.leaveYear} />
        </div>
      </>
    )
  }

  const isAdmin = data.role === 'admin'
  const tree = !isAdmin && sp.view === 'tree'
  const q = (sp.q ?? '').trim().toLowerCase()
  const managerFilter = isAdmin ? (sp.manager ?? '') : ''

  let rows = data.rows.filter((r) => isAdmin || r.id !== meId)
  if (q) rows = rows.filter((r) => `${r.name} ${r.username} ${r.jobTitle}`.toLowerCase().includes(q))
  if (managerFilter) rows = rows.filter((r) => r.managerId === managerFilter)
  if (!tree) rows = [...rows].sort((a, b) => a.name.localeCompare(b.name))
  const minDepth = rows.length ? Math.min(...rows.map((r) => r.depth)) : 0

  return (
    <>
      <PageHeader
        crumb="Team"
        title={isAdmin ? 'Everyone' : 'Your team'}
        subtitle={isAdmin ? 'Everyone in Daylight. Add or move people in the admin panel.' : 'Everyone who reports to you, directly or through another manager.'}
      />

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4">
          {isAdmin ? (
            <form className="flex flex-wrap items-center gap-3" role="search">
              <label className="relative">
                <span className="sr-only">Search people</span>
                <SearchIcon width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input name="q" defaultValue={sp.q ?? ''} placeholder="Search by name" className="field-input w-64 py-2 pl-9" />
              </label>
              <label className="flex items-center gap-2 text-[13px] text-muted">
                Manager
                <select name="manager" defaultValue={managerFilter} className="field-input w-56 py-2">
                  <option value="">Anyone</option>
                  {data.managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="btn btn-secondary py-2">
                Apply
              </button>
            </form>
          ) : (
            <div role="group" aria-label="Layout" className="flex items-center rounded-xl bg-[#f1f3f6] p-1">
              {[
                ['flat', 'List'],
                ['tree', 'By manager'],
              ].map(([v, label]) => {
                const active = (v === 'tree') === tree
                return (
                  <Link
                    key={v}
                    href={v === 'tree' ? '/team?view=tree' : '/team'}
                    aria-current={active ? 'page' : undefined}
                    className={`rounded-[9px] px-4 py-1.5 text-[13px] font-medium ${active ? 'bg-surface text-brand shadow-[var(--shadow-seg)]' : 'text-ink-2'}`}
                  >
                    {label}
                  </Link>
                )
              })}
            </div>
          )}
          <span className="text-[12px] text-muted">
            {rows.length} {rows.length === 1 ? 'person' : 'people'} · days taken in {data.leaveYear}
          </span>
        </div>

        {rows.length ? (
          <table className="w-full text-left text-[13px]">
            <thead className="bg-subtle text-[12px] text-ink-2">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Person</th>
                <th scope="col" className="px-5 py-3 font-medium">Manager</th>
                <th scope="col" className="px-5 py-3 font-medium">Days taken</th>
                <th scope="col" className="px-5 py-3 font-medium">Next leave</th>
                <th scope="col" className="px-5 py-3 font-medium">Today</th>
                <th scope="col" className="w-10"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="group relative hover:bg-subtle">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3" style={tree ? { paddingLeft: (r.depth - minDepth) * 28 } : undefined}>
                      <Avatar initials={r.initials} tint={r.id === meId ? 'self' : r.avatarTint} url={r.avatarUrl} />
                      <div>
                        <Link href={`/team/${r.username}`} className="font-medium text-ink after:absolute after:inset-0 hover:underline">
                          {r.name}
                          {r.id === meId && <span className="font-normal text-muted"> (you)</span>}
                        </Link>
                        <p className="text-[12px] text-muted">{r.jobTitle}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-ink-2">{r.managerName ?? '—'}</td>
                  <td className="px-5 py-3.5 text-ink-2">{formatDays(r.daysTaken)}</td>
                  <td className="px-5 py-3.5 text-ink-2">
                    {r.nextLeave ? (
                      <span className="flex items-center gap-2">
                        {`${dayParts(r.nextLeave.date).weekdayShort} ${dayParts(r.nextLeave.date).day} ${dayParts(r.nextLeave.date).monthShort}`}
                        {r.nextLeave.portion !== 'full' && <Badge tone="half">{PORTION_LABEL[r.nextLeave.portion]}</Badge>}
                      </span>
                    ) : (
                      <span className="text-faint">None booked</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    {r.outToday ? <Badge tone="warn">Out{r.outToday !== 'full' ? ` · ${PORTION_LABEL[r.outToday]}` : ''}</Badge> : <span className="text-faint">In</span>}
                  </td>
                  <td className="pr-4 text-faint group-hover:text-ink-2">
                    <ChevronRightIcon width={16} height={16} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState
            title={q || managerFilter ? 'No one matches that search' : 'No one reports to you yet'}
            body={q || managerFilter ? 'Try another name or manager.' : 'When people are added below you, they’ll appear here.'}
          />
        )}
      </section>
    </>
  )
}

function PersonCard({ row, leaveYear }: { row: TeamRow; leaveYear: number }) {
  return (
    <section className="card flex items-center gap-4 px-6 py-6">
      <Avatar initials={row.initials} tint="self" url={row.avatarUrl} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-[18px] font-semibold text-ink">{row.name}</p>
        <p className="text-[13px] text-muted">
          {row.jobTitle} · {row.username}
        </p>
        <p className="mt-2 text-[13px] text-ink-2">
          {formatDays(row.daysTaken)} days taken in {leaveYear}
        </p>
      </div>
      <Link href={`/team/${row.username}`} className="btn btn-secondary">
        Details
      </Link>
    </section>
  )
}
