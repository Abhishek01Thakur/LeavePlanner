import type { Metadata } from 'next'

import { PageHeader } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { getSettings, initialsOf } from '@/lib/leave/queries'
import type { Media } from '@/payload-types'

import { LeaveSettingsForm, PasswordForm, PreferencesForm, ProfileForm } from './forms'

export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage() {
  const user = await requireUser('/settings')
  const avatar = user.avatar && typeof user.avatar === 'object' ? (user.avatar as Media) : null
  const settings = user.role === 'admin' ? await getSettings(user) : null

  return (
    <>
      <PageHeader crumb="Settings" title="Settings" subtitle="Your profile, password and planner preferences." />
      <div className="flex max-w-3xl flex-col gap-5">
        <ProfileForm
          profile={{
            name: user.name,
            jobTitle: user.jobTitle ?? '',
            username: user.username,
            avatarTint: user.avatarTint ?? '',
            avatarUrl: avatar?.url ?? null,
            initials: initialsOf(user.name),
          }}
        />
        <PasswordForm />
        <PreferencesForm mode={user.preferredMarkMode ?? 'full'} />
        {settings && <LeaveSettingsForm settings={settings} />}
      </div>
    </>
  )
}
