import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { AppShell } from '@/components/shell/AppShell'
import { ToastProvider } from '@/components/Toast'
import { getCurrentUser } from '@/lib/auth'
import { initialsOf } from '@/lib/leave/queries'
import type { Media } from '@/payload-types'

/** Protected area: every page here is per-user and dynamic. Pages also call requireUser(path) for ?next=. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const avatar = user.avatar && typeof user.avatar === 'object' ? (user.avatar as Media) : null
  return (
    <ToastProvider>
      <AppShell
        account={{ name: user.name, username: user.username, initials: initialsOf(user.name), avatarUrl: avatar?.url ?? null }}
      >
        {children}
      </AppShell>
    </ToastProvider>
  )
}
