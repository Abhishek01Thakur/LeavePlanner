'use client'

import { useRouter } from 'next/navigation'
import { useOptimistic, useTransition, type KeyboardEvent } from 'react'

import { Avatar } from '@/components/Avatar'
import { useToast } from '@/components/Toast'
import { nextPortion } from '@/lib/leave/calc'
import { PORTION_LABEL, PORTION_LONG, type AvatarTint, type Portion } from '@/lib/leave/constants'

import { setLeave } from '../actions'
import { GRID_COLS } from './grid'
import { useMarkMode } from './MarkMode'

export type CellEntry = { portion: Portion; bookedById: string | null; bookedByName: string | null }
export type DayCol = { date: string; label: string; weekStart: boolean; today: boolean }
export type RowPerson = {
  id: string
  name: string
  jobTitle: string
  initials: string
  avatarUrl: string | null
  avatarTint: AvatarTint | null
  via: string | null
}


export function LeaveRow({
  rowIndex,
  person,
  isYou,
  editable,
  days,
  entries,
}: {
  rowIndex: number
  person: RowPerson
  isYou: boolean
  editable: boolean
  days: DayCol[]
  entries: Record<string, CellEntry>
}) {
  const mode = useMarkMode()
  const router = useRouter()
  const toast = useToast()
  const [pending, startTransition] = useTransition()
  const [optimistic, apply] = useOptimistic(
    entries,
    (state, change: { date: string; portion: Portion | null; by: string }) => {
      const next = { ...state }
      if (change.portion) next[change.date] = { portion: change.portion, bookedById: change.by, bookedByName: null }
      else delete next[change.date]
      return next
    },
  )

  const mark = (date: string) => {
    const portion = nextPortion(optimistic[date]?.portion ?? null, mode)
    startTransition(async () => {
      apply({ date, portion, by: '__me__' })
      const res = await setLeave({ personId: person.id, date, portion })
      if (!res.ok) {
        toast(res.error.message)
        return
      }
      router.refresh()
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, col: number) => {
    const moves: Record<string, [number, number]> = {
      ArrowRight: [0, 1],
      ArrowLeft: [0, -1],
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
    }
    const m = moves[e.key]
    if (!m) return
    const target = document.querySelector<HTMLButtonElement>(`[data-cell="${rowIndex + m[0]}:${col + m[1]}"]`)
    if (target) {
      e.preventDefault()
      target.focus()
    }
  }

  const name = isYou ? 'You' : person.name
  return (
    <div role="row" className={`${GRID_COLS} border-b border-line ${isYou ? 'bg-[#fbfcfe]' : ''}`} aria-busy={pending}>
      <div role="rowheader" className="flex items-center gap-3 px-5 py-4">
        <Avatar initials={person.initials} url={person.avatarUrl} tint={isYou ? 'self' : person.avatarTint} />
        <div className="min-w-0">
          <div className="truncate text-[15px] font-medium text-ink">{name}</div>
          <div className="truncate text-[12px] text-muted" title={person.jobTitle}>
            {person.jobTitle}
          </div>
          {person.via && <div className="truncate text-[11px] text-faint">via {person.via}</div>}
        </div>
      </div>
      {days.map((d, col) => {
        const entry = optimistic[d.date]
        const bookedByOther = entry && entry.bookedById && entry.bookedById !== person.id && entry.bookedById !== '__me__'
        const tip = bookedByOther && entry.bookedByName ? `Booked by ${entry.bookedByName}` : undefined
        const chip = entry ? (
          <span
            title={tip}
            className={`relative inline-flex h-8 w-[62px] items-center justify-center rounded-md text-[11px] font-semibold ${
              entry.portion === 'full' ? 'bg-chip-full text-chip-full-ink' : 'chip-half'
            }`}
          >
            {PORTION_LABEL[entry.portion]}
            {bookedByOther && (
              <span className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-white bg-brand" aria-hidden />
            )}
          </span>
        ) : null
        const cellCls = `flex items-center justify-center border-l ${d.weekStart ? 'border-line-strong' : 'border-line'} ${
          entry ? 'bg-cell-booked' : ''
        }`

        if (!editable) {
          return (
            <div key={d.date} role="gridcell" className={cellCls}>
              {chip}
              {entry && <span className="sr-only">{`${PORTION_LONG[entry.portion]}${tip ? `, ${tip}` : ''}`}</span>}
            </div>
          )
        }

        const next = nextPortion(entry?.portion ?? null, mode)
        const label = `${name}, ${d.label}, ${entry ? PORTION_LONG[entry.portion] : 'not booked'}${tip ? ` (${tip})` : ''}. ${
          next ? `Mark ${PORTION_LONG[next].toLowerCase()}` : 'Remove leave'
        }`
        return (
          <div key={d.date} role="gridcell" className={cellCls}>
            <button
              type="button"
              data-cell={`${rowIndex}:${col}`}
              aria-label={label}
              onClick={() => mark(d.date)}
              onKeyDown={(e) => onKeyDown(e, col)}
              className="group flex h-full min-h-[72px] w-full items-center justify-center hover:bg-[#f3f6ff] focus-visible:bg-[#f3f6ff]"
            >
              {chip ?? (
                <span className="h-8 w-[62px] rounded-md border border-dashed border-transparent group-hover:border-[#c9d3f5]" aria-hidden />
              )}
            </button>
          </div>
        )
      })}
    </div>
  )
}
