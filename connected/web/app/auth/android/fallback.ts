import { NextResponse } from "next/server";

// Android opens this verified App Link when the matching app is installed.
// The fallback never echoes the authorization code or presents a token.
export function GET() {
  return new NextResponse(
    "Open the matching LongLiv Android app and start Google sign-in again. If prompted, allow it to open verified LongLiv links.",
    {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    },
  );
}
