import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'
import { canAccess, homeForRole, isRole } from '@/lib/roles'

/** Same name as lib/view-as.ts (that module is server-only, so it isn't imported here). */
const VIEW_AS_COOKIE = 'ps_view_as'

export default withAuth(
  function proxy(req) {
    const role = req.nextauth.token?.role
    const path = req.nextUrl.pathname
    if (!isRole(role)) return NextResponse.redirect(new URL('/auth/login', req.url))
    // A super admin viewing a shop (lib/view-as.ts) may open its admin pages; the pages check the
    // signed cookie themselves and every change is refused there.
    const viewingShop = role === 'super_admin' && req.cookies.has(VIEW_AS_COOKIE) && canAccess('admin', path)
    if (!viewingShop && !canAccess(role, path)) {
      return NextResponse.redirect(new URL(homeForRole(role), req.url))
    }
    return NextResponse.next()
  },
  { callbacks: { authorized: ({ token }) => !!token }, pages: { signIn: '/auth/login' } }
)

export const config = { matcher: ['/platform/:path*', '/dashboard/:path*', '/tables/:path*', '/menu/:path*', '/kds/:path*', '/reports/:path*', '/users/:path*', '/notifications/:path*', '/profile/:path*', '/website/:path*', '/help/:path*'] }

