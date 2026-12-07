'use client'

import { useSearchParams } from 'next/navigation'
import { useActionState } from 'react'

import { signInAction } from '@/lib/auth/actions'

export function LoginForm() {
  const next = useSearchParams().get('next') ?? '/overview'
  const [state, action, pending] = useActionState(signInAction, null)
  const error = state && !state.ok ? state.error : null

  return (
    <form action={action} className="mt-6 flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {error && (
        <div role="alert" className={`rounded-xl px-4 py-3 text-[13px] ${error.code === 'inactive' ? 'bg-warn-soft text-warn' : 'bg-danger-soft text-danger'}`}>
          {error.message}
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
        Username
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          placeholder="e.g. alex.morgan"
          className="field-input font-normal"
          aria-invalid={error?.code === 'invalid' || error?.code === 'missing'}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
        Password
        <input name="password" type="password" autoComplete="current-password" required className="field-input font-normal" />
      </label>
      <button type="submit" disabled={pending} className="btn btn-primary mt-2 justify-center py-2.5">
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}
