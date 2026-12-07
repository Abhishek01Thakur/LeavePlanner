'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { Avatar } from '@/components/Avatar'
import { LogOutIcon, MoreIcon, UserIcon } from '@/components/icons'
import { signOutAction } from '@/lib/auth/actions'

export type AccountSummary = { name: string; username: string; initials: string; avatarUrl: string | null }

/**
 * Account block at the foot of the sidebar. Signed-in pages pass `account`; static pages
 * (Help) leave it out and the block loads the current user on the client.
 */
export function AccountMenu({ account }: { account?: AccountSummary | null }) {
  const [me, setMe] = useState<AccountSummary | null>(account ?? null)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (account) return
    let cancelled = false
    fetch('/api/users/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const u = data?.user
        if (!cancelled && u?.name) {
          setMe({
            name: u.name,
            username: u.username,
            initials: u.name.split(/\s+/).slice(0, 2).map((p: string) => p[0]?.toUpperCase()).join(''),
            avatarUrl: typeof u.avatar === 'object' ? (u.avatar?.url ?? null) : null,
          })
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [account])

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!me) {
    return (
      <div className="flex items-center justify-between px-2 py-1">
        <Link href="/login" className="btn btn-secondary w-full justify-center">
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <div ref={ref} className="relative flex items-center gap-3 px-2 py-1">
      <Avatar initials={me.initials} url={me.avatarUrl} tint="self" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium text-ink">{me.name}</div>
        <div className="truncate text-[12px] text-muted">{me.username}</div>
      </div>
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg p-1.5 text-faint hover:bg-subtle hover:text-ink-2"
      >
        <MoreIcon />
      </button>
      {open && (
        <div role="menu" className="card absolute bottom-14 right-0 z-30 w-56 p-1.5 shadow-lg">
          <Link
            role="menuitem"
            href="/settings"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[14px] text-ink-2 hover:bg-subtle"
          >
            <UserIcon width={18} height={18} /> Profile &amp; settings
          </Link>
          <form action={signOutAction}>
            <button
              role="menuitem"
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[14px] text-ink-2 hover:bg-subtle"
            >
              <LogOutIcon width={18} height={18} /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
