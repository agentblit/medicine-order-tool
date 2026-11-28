import { NextResponse } from "next/server";

/**
 * Accounts come from Agentblit; there is no separate sign-up.
 * Relative Location: behind the gateway, the request origin is the pod's localhost.
 */
export function GET() {
  return new NextResponse(null, { status: 307, headers: { Location: "/login" } });
}
