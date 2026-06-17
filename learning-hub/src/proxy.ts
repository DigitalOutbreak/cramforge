import { NextResponse } from "next/server";

export function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: ["/read/:path*", "/books/:path*", "/upload/:path*"],
};
