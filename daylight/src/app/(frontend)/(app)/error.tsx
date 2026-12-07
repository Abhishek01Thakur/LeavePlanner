'use client'

import { EmptyState } from '@/components/ui'

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mt-6">
      <EmptyState
        title="Something went wrong loading this page"
        body="Your leave is safe. Try again, and if it keeps happening, let your admin know."
        action={
          <button type="button" onClick={reset} className="btn btn-primary">
            Try again
          </button>
        }
      />
    </div>
  )
}
