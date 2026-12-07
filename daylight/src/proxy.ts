import { NextResponse, type NextRequest } from 'next/server'

/**
 * Fast path for signed-out visits to protected pages: redirect to /login?next=… before rendering.
 * This only checks that a session cookie exists; the (app) layout and each page verify it.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has('payload-token')) return NextResponse.next()
  const url = request.nextUrl.clone()
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`
  url.pathname = '/login'
  url.search = `?next=${encodeURIComponent(next)}`
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ['/overview/:path*', '/leave-planner/:path*', '/team/:path*', '/settings/:path*'],
}
