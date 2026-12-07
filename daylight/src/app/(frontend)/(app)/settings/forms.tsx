'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useRef, type ReactNode } from 'react'

import { Avatar } from '@/components/Avatar'
import type { ActionResult } from '@/lib/actions'
import { AVATAR_TINTS, type AvatarTint } from '@/lib/leave/constants'

import { changePassword, updateLeaveSettings, updatePreferences, updateProfile } from './actions'

type Action = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>

function useForm(action: Action, { reset = false } = {}) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction, pending] = useActionState(action, null)
  useEffect(() => {
    if (state?.ok) {
      if (reset) formRef.current?.reset()
      router.refresh()
    }
  }, [state, reset, router])
  const fieldError = (name: string) => (state && !state.ok ? state.error.fields?.[name] : undefined)
  return { state, formAction, pending, formRef, fieldError }
}

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="card">
      <div className="border-b border-line px-6 py-4">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  )
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
      {label}
      {children}
      {hint && !error && <span className="text-[12px] font-normal text-muted">{hint}</span>}
      {error && <span className="text-[12px] font-normal text-danger">{error}</span>}
    </label>
  )
}

function Footer({ state, pending, label = 'Save changes' }: { state: ActionResult | null; pending: boolean; label?: string }) {
  return (
    <div className="mt-5 flex items-center gap-4">
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? 'Saving…' : label}
      </button>
      <span role="status" className="text-[13px]">
        {state?.ok && <span className="text-good">Saved</span>}
        {state && !state.ok && <span className="text-danger">{state.error.message}</span>}
      </span>
    </div>
  )
}

export function ProfileForm({
  profile,
}: {
  profile: { name: string; jobTitle: string; username: string; avatarTint: string; avatarUrl: string | null; initials: string }
}) {
  const { state, formAction, pending, fieldError } = useForm(updateProfile)
  return (
    <Card title="Profile" description="How you appear to your manager and team.">
      <form action={formAction} className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 sm:col-span-2">
          <Avatar initials={profile.initials} url={profile.avatarUrl} tint="self" size="lg" />
          <div className="flex flex-col gap-1.5 text-[13px]">
            <Field label="Photo" error={fieldError('avatar')} hint="PNG, JPG, WebP or GIF, up to 2 MB.">
              <input type="file" name="avatar" accept="image/png,image/jpeg,image/webp,image/gif" className="text-[13px] font-normal" />
            </Field>
            {profile.avatarUrl && (
              <label className="flex items-center gap-2 text-[13px] text-ink-2">
                <input type="checkbox" name="removeAvatar" /> Remove photo
              </label>
            )}
          </div>
        </div>
        <Field label="Name" error={fieldError('name')}>
          <input name="name" defaultValue={profile.name} required maxLength={80} className="field-input font-normal" />
        </Field>
        <Field label="Job title" error={fieldError('jobTitle')}>
          <input name="jobTitle" defaultValue={profile.jobTitle} maxLength={80} className="field-input font-normal" />
        </Field>
        <Field label="Username" hint="Your sign-in name. Ask an admin to change it.">
          <input value={profile.username} readOnly disabled className="field-input bg-subtle font-normal text-muted" />
        </Field>
        <Field label="Avatar colour" error={fieldError('avatarTint')} hint="Used when you don’t have a photo.">
          <select name="avatarTint" defaultValue={profile.avatarTint} className="field-input font-normal">
            <option value="">Default</option>
            {AVATAR_TINTS.map((t: AvatarTint) => (
              <option key={t} value={t}>
                {t[0]!.toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Footer state={state} pending={pending} />
        </div>
      </form>
    </Card>
  )
}

export function PasswordForm() {
  const { state, formAction, pending, formRef, fieldError } = useForm(changePassword, { reset: true })
  return (
    <Card title="Password" description="Use at least 10 characters.">
      <form ref={formRef} action={formAction} className="grid gap-4 sm:grid-cols-3">
        <Field label="Current password" error={fieldError('currentPassword')}>
          <input type="password" name="currentPassword" autoComplete="current-password" className="field-input font-normal" />
        </Field>
        <Field label="New password" error={fieldError('newPassword')}>
          <input type="password" name="newPassword" autoComplete="new-password" minLength={10} className="field-input font-normal" />
        </Field>
        <Field label="Confirm new password" error={fieldError('confirmPassword')}>
          <input type="password" name="confirmPassword" autoComplete="new-password" className="field-input font-normal" />
        </Field>
        <div className="sm:col-span-3">
          <Footer state={state} pending={pending} label="Change password" />
        </div>
      </form>
    </Card>
  )
}

export function PreferencesForm({ mode }: { mode: string }) {
  const { state, formAction, pending } = useForm(updatePreferences)
  return (
    <Card title="Preferences" description="What “Mark as” starts on when you open the planner.">
      <form action={formAction}>
        <fieldset className="flex flex-wrap gap-3">
          <legend className="sr-only">Default “Mark as” mode</legend>
          {[
            ['full', 'Full day'],
            ['am', 'AM'],
            ['pm', 'PM'],
          ].map(([v, label]) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line-strong px-4 py-2.5 text-[14px] has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:text-brand">
              <input type="radio" name="preferredMarkMode" value={v} defaultChecked={mode === v} className="accent-[var(--color-brand)]" />
              {label}
            </label>
          ))}
        </fieldset>
        <Footer state={state} pending={pending} />
      </form>
    </Card>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function LeaveSettingsForm({
  settings,
}: {
  settings: { coverageThresholdPercent: number; defaultAnnualEntitlement: number; leaveYearStartMonth: number }
}) {
  const { state, formAction, pending, fieldError } = useForm(updateLeaveSettings)
  return (
    <Card title="Leave settings" description="Admins only. These apply to everyone.">
      <form action={formAction} className="grid gap-4 sm:grid-cols-3">
        <Field label="Coverage threshold (%)" error={fieldError('coverageThresholdPercent')} hint="A day is Good above this.">
          <input type="number" name="coverageThresholdPercent" min={0} max={100} defaultValue={settings.coverageThresholdPercent} className="field-input font-normal" />
        </Field>
        <Field label="Default annual leave (days)" error={fieldError('defaultAnnualEntitlement')}>
          <input type="number" name="defaultAnnualEntitlement" min={0} max={365} step={0.5} defaultValue={settings.defaultAnnualEntitlement} className="field-input font-normal" />
        </Field>
        <Field label="Leave year starts" error={fieldError('leaveYearStartMonth')}>
          <select name="leaveYearStartMonth" defaultValue={settings.leaveYearStartMonth} className="field-input font-normal">
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-3">
          <Footer state={state} pending={pending} />
        </div>
      </form>
    </Card>
  )
}
