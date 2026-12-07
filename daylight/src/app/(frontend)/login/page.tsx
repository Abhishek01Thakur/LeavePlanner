import type { Metadata } from 'next'
import { Suspense } from 'react'

import { SparkleIcon } from '@/components/icons'

import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: 'Sign in' }

/** Static shell; the form is a client component. */
export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex items-center justify-center gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#4c6bff] to-[#3049e0] text-white shadow-sm">
            <SparkleIcon width={22} height={22} />
          </span>
          <span className="text-[24px] font-semibold tracking-tight">Daylight</span>
        </div>
        <div className="card px-8 py-8">
          <h1 className="text-[22px] font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1.5 text-[14px] text-muted">Use your work username and password.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-[13px] text-muted">
          Trouble signing in? Ask your Daylight admin.
        </p>
      </div>
    </div>
  )
}
