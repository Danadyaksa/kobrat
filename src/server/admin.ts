import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const sessionCookie = "kobrat-admin";
export const lifetime = 8 * 60 * 60;

export function usesBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function localOnly(req: NextRequest) {
  return process.env.NODE_ENV === "development" && !process.env.VERCEL &&
    !usesBlob() && !process.env.KOBRAT_ADMIN_PASSWORD &&
    ["127.0.0.1", "localhost", "[::1]"].includes(req.nextUrl.hostname);
}

export function adminMode(req: NextRequest) {
  if (localOnly(req)) return "local";
  if (!usesBlob() || (process.env.KOBRAT_ADMIN_PASSWORD?.length ?? 0) < 16 ||
      process.env.VERCEL_ENV === "preview") return "unconfigured";
  return "protected";
}

function equal(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function sign(value: string) {
  return createHmac("sha256", process.env.KOBRAT_ADMIN_PASSWORD!)
    .update("kobrat-admin:" + value).digest("base64url");
}

export function newSession(password: string) {
  if (!process.env.KOBRAT_ADMIN_PASSWORD || !equal(password, process.env.KOBRAT_ADMIN_PASSWORD)) return null;
  const value = `${Date.now() + lifetime * 1000}.${randomBytes(16).toString("hex")}`;
  return `${value}.${sign(value)}`;
}

export function isAdmin(req: NextRequest) {
  const mode = adminMode(req);
  if (mode === "local") return true;
  if (mode !== "protected") return false;
  const token = req.cookies.get(sessionCookie)?.value ?? "";
  const [until, nonce, signature, extra] = token.split(".");
  return !extra && !!nonce && !!signature && Number(until) > Date.now() &&
    equal(signature, sign(until + "." + nonce));
}

export function checkOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  const protocol = process.env.VERCEL ? "https:" : req.nextUrl.protocol;
  if (!host || !origin || origin !== `${protocol}//${host}`) {
    return NextResponse.json({ error: "Permintaan harus berasal dari situs ini." }, { status: 403 });
  }
}

export function requireAdmin(req: NextRequest) {
  const denied = checkOrigin(req);
  if (denied) return denied;
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Sesi admin tidak aktif. Masuk kembali." }, { status: 401 });
  }
}
