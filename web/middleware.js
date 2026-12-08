import { NextResponse } from 'next/server';

// Quick gate: no session cookie -> login page. The real JWT check happens in app/admin/layout.js
// and again inside every microservice, so this is only a first filter.
export function middleware(req) {
  if (req.cookies.get('kotlimenu_session')?.value) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/admin/:path*'] };
