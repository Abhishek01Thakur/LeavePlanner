'use client'

import { createContext, useContext, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { PORTIONS, type Portion } from '@/lib/leave/constants'

const MarkModeContext = createContext<Portion>('full')
const SetMarkModeContext = createContext<(p: Portion) => void>(() => {})

export const useMarkMode = () => useContext(MarkModeContext)

export function MarkModeProvider({ initial, children }: { initial: Portion; children: ReactNode }) {
  const [mode, setMode] = useState<Portion>(initial)
  return (
    <SetMarkModeContext.Provider value={setMode}>
      <MarkModeContext.Provider value={mode}>{children}</MarkModeContext.Provider>
    </SetMarkModeContext.Provider>
  )
}

const LABELS: Record<Portion, string> = { full: 'Full day', am: 'AM', pm: 'PM' }

/** "Mark as  Full day | AM | PM" — a radio group with roving focus. */
export function MarkAsControl() {
  const mode = useMarkMode()
  const setMode = useContext(SetMarkModeContext)
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = PORTIONS.indexOf(mode)
    let next = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % PORTIONS.length
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i + PORTIONS.length - 1) % PORTIONS.length
    if (next >= 0) {
      e.preventDefault()
      setMode(PORTIONS[next]!)
      refs.current[next]?.focus()
    }
  }

  return (
    <div className="flex items-center gap-3">
      <span id="mark-as-label" className="text-[13px] text-muted">
        Mark as
      </span>
      <div
        role="radiogroup"
        aria-labelledby="mark-as-label"
        onKeyDown={onKeyDown}
        className="flex items-center rounded-xl bg-[#f1f3f6] p-1"
      >
        {PORTIONS.map((p, i) => {
          const selected = p === mode
          return (
            <button
              key={p}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setMode(p)}
              className={`rounded-[9px] px-4 py-1.5 text-[13px] font-medium transition-colors ${
                selected ? 'bg-surface text-brand shadow-[var(--shadow-seg)]' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {LABELS[p]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
