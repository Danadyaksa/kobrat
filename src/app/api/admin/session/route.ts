import { NextRequest, NextResponse } from "next/server";
import { adminMode, checkOrigin, isAdmin, lifetime, newSession, sessionCookie } from "@/server/admin";

const headers = { "Cache-Control": "private, no-store" };

export function GET(req: NextRequest) {
  return NextResponse.json({ mode: adminMode(req), authenticated: isAdmin(req) }, { headers });
}

export async function POST(req: NextRequest) {
  const denied = checkOrigin(req);
  if (denied) return denied;
  if (adminMode(req) !== "protected") return new NextResponse(null, { status: 503 });
  const body = await req.json().catch(() => null);
  const token = typeof body?.password === "string" && body.password.length <= 512
    ? newSession(body.password) : null;
  if (!token) return new NextResponse(null, { status: 401, headers });
  const res = NextResponse.json({ authenticated: true }, { headers });
  res.cookies.set(sessionCookie, token, {
    httpOnly: true, secure: true, sameSite: "strict", path: "/api", maxAge: lifetime,
  });
  return res;
}

export function DELETE(req: NextRequest) {
  const denied = checkOrigin(req);
  if (denied) return denied;
  const res = new NextResponse(null, { status: 204, headers });
  res.cookies.set(sessionCookie, "", {
    httpOnly: true, secure: true, sameSite: "strict", path: "/api", maxAge: 0,
  });
  return res;
}
