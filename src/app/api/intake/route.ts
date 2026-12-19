import { NextRequest, NextResponse } from "next/server";
import { getDefaultIntakeDeps, handleIntakeRequest } from "@/lib/intake/handler";

export const runtime = "nodejs";

function extractClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_REQUEST",
        message: "Request body must be valid JSON.",
      },
      { status: 400 },
    );
  }

  const ip = extractClientIp(request);
  const result = await handleIntakeRequest(body, ip, getDefaultIntakeDeps());
  return NextResponse.json(result.body, { status: result.status });
}
