import { NextResponse } from 'next/server';

// Only /admin/* is gated here: no session cookie -> login page. The real JWT check happens in
// app/admin/layout.js and again inside every microservice, so this is only a first filter.
// Everything else stays public by design: the landing page (/), /explore, /restaurants/*,
// /display/*, /sitemap.xml, /robots.txt, /api/public/*, /api/display/*, /api/media/* and static assets.
export function middleware(req) {
  if (req.cookies.get('kotlimenu_session')?.value) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/super-admin/login';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/admin/:path*'] };
