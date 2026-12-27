import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { makeRequestContext, withRequestContext } from '@/lib/server/observability/request-context';

/** JSON error with the stable code the mobile app switches on. */
export function apiError(status: number, error: string, message: string): NextResponse {
  return NextResponse.json({ error, message }, { status });
}

/** Runs a handler with request context and stamps `x-request-id` on the response. */
export async function handle(
  req: NextRequest,
  run: () => Promise<NextResponse>,
): Promise<NextResponse> {
  const ctx = makeRequestContext(req.headers);
  return withRequestContext(ctx, async () => {
    const res = await run();
    res.headers.set('x-request-id', ctx.requestId);
    return res;
  });
}
