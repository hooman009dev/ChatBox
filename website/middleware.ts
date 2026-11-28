import { NextRequest, NextResponse } from "next/server";

const AUTH_PATHS = new Set(["/login", "/register"]);
const SESSION_COOKIE = "chatbox_session";
const ADMIN_SESSION_COOKIE = "admin_session";

function redirectTo(req:NextRequest,path:string){
  const forwardedHost=req.headers.get('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase();
  const requestHost=(forwardedHost||req.headers.get('host')||req.nextUrl.host).trim().toLowerCase();
  const safeHost=requestHost==='chatbox.hooman009.ir'||requestHost==='chatbox.hooman009.ir:443'||requestHost==='chatbox.abresabz.ir'||requestHost==='chatbox.abresabz.ir:443'||/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(requestHost)
    ?requestHost:process.env.NODE_ENV==='production'?'chatbox.hooman009.ir':req.nextUrl.host;
  const forwardedProto=req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const protocol=forwardedProto==='https'||forwardedProto==='http'?forwardedProto:safeHost.startsWith('localhost')||safeHost.startsWith('127.')?req.nextUrl.protocol.replace(':',''):'https';
  const destination=new URL(path,`${protocol}://${safeHost}`);
  return NextResponse.redirect(destination,307);
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host=(req.headers.get('x-forwarded-host')?.split(',')[0]||req.headers.get('host')||req.nextUrl.host).trim().toLowerCase().replace(/:443$/,'');
  if(host==='chatbox.abresabz.ir'&&!pathname.startsWith('/api/')&&!pathname.startsWith('/_next/')&&!pathname.startsWith('/.well-known/acme-challenge/'))return NextResponse.redirect(new URL(req.nextUrl.pathname+req.nextUrl.search,'https://chatbox.hooman009.ir'),308);


  // Skip API/static files.
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  // Handle admin routes
  if (pathname.startsWith("/admin")) {
    // Allow API routes without middleware interference
    if (pathname.startsWith("/admin/api/")) {
      return NextResponse.next();
    }
    
    const hasAdminSession = Boolean(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
    
    // Allow access to login page without session
    if (pathname === "/admin/login") {
      // Session validity is checked by the server page, not cookie presence.
      return NextResponse.next();
    }
    
    // All other admin routes require authentication
    if (!hasAdminSession) {
      const path="/admin/login"+req.nextUrl.search;
      return redirectTo(req,path);
    }
    
    return NextResponse.next();
  }

  // Handle regular user routes
  const hasSessionCookie = Boolean(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/" && !hasSessionCookie) {
    return redirectTo(req,"/login"+req.nextUrl.search);
  }

  if (AUTH_PATHS.has(pathname) && hasSessionCookie) {
    return redirectTo(req,"/"+req.nextUrl.search);
  }

  return NextResponse.next();
}

export const config = {
  // API routes enforce their own authentication and upload quotas. Do not clone
  // multipart bodies through middleware (Next 15 defaults to a 10 MB clone).
  matcher: ["/((?!api|admin/api(?:/|$)|_next/static|_next/image|favicon.ico).*)"]
};
