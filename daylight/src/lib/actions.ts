import { Forbidden, ValidationError } from 'payload'

export type ActionError = { code: string; message: string; fields?: Record<string, string> }
export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: ActionError }

/** Turns Payload / unknown errors into a serializable, user-readable error. */
export function toActionError(err: unknown): ActionError {
  if (err instanceof ValidationError) {
    const fields: Record<string, string> = {}
    for (const e of err.data?.errors ?? []) if (e.path) fields[e.path] = e.message
    const first = err.data?.errors?.[0]?.message
    return { code: 'invalid', message: first ?? 'Please check the highlighted fields.', fields }
  }
  if (err instanceof Forbidden) {
    return { code: 'forbidden', message: 'You don’t have permission to do that.' }
  }
  const message = err instanceof Error ? err.message : ''
  if (/forbidden|not allowed/i.test(message)) {
    return { code: 'forbidden', message: 'You don’t have permission to do that.' }
  }
  console.error(err)
  return { code: 'error', message: 'Something went wrong. Please try again.' }
}
