import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// This function can be marked `async` if using `await` inside
export function middleware(request: NextRequest) {
  // Log the pathname to help with debugging
  console.log("Middleware running for path:", request.nextUrl.pathname)

  // Return the response unchanged
  return NextResponse.next()
}

// See "Matching Paths" below to learn more
export const config = {
  matcher: ["/dashboard/:path*", "/editor/:path*", "/exercises/:path*", "/profile/:path*", "/progress/:path*"],
}
