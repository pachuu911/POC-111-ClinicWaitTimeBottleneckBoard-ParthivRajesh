import type { NextRequest } from "next/server";

/**
 * Passes read-only requests to the FastAPI service. The browser only ever talks to this
 * server, so the API address stays private and can be changed with API_URL at run time.
 */
const ENDPOINTS = new Set(["health", "meta", "board", "delays", "slot"]);

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ endpoint: string }> }) {
  const { endpoint } = await params;
  if (!ENDPOINTS.has(endpoint)) return Response.json({ detail: "Not found" }, { status: 404 });

  const base = (process.env.API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
  try {
    const answer = await fetch(`${base}/api/${endpoint}${request.nextUrl.search}`, {
      cache: "no-store", signal: AbortSignal.timeout(20_000),
    });
    return new Response(answer.body, {
      status: answer.status,
      headers: { "content-type": answer.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json({ detail: "The data service is not responding. Check that the API is running." }, { status: 502 });
  }
}
