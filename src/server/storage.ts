import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import type { Member } from "@/data/members";
import type { Moment } from "@/data/moments";
import { usesBlob } from "./admin";

type Collections = { members: Member[]; moments: Moment[] };
type Collection = keyof Collections;
type Snapshot<K extends Collection> = { data: Collections[K]; etag?: string };

const files = {
  members: path.join(process.cwd(), "data", "members.json"),
  moments: path.join(process.cwd(), "data", "moments.json"),
};

async function seed(key: Collection) {
  try {
    return await fs.readFile(files[key], "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return fs.readFile(path.join(process.cwd(), "src", "data", key + ".json"), "utf8");
  }
}

// Only a missing object may fall back to the version deployed with the app.
// A failed read must never be used as the basis for an overwrite.
export async function readCollection<K extends Collection>(key: K): Promise<Snapshot<K>> {
  let text: string | undefined;
  let etag: string | undefined;
  if (usesBlob()) {
    const { get } = await import("@vercel/blob");
    const result = await get("kobrat/data/" + key + ".json", { access: "private", useCache: false });
    if (result) {
      if (result.statusCode !== 200 || !result.blob.etag) throw new Error("Invalid storage response");
      etag = result.blob.etag;
      text = await new Response(result.stream).text();
    }
  }
  const data = JSON.parse(text ?? await seed(key));
  if (!Array.isArray(data)) throw new Error("Invalid collection");
  return { data: data as Collections[K], etag };
}

export async function writeCollection<K extends Collection>(key: K, data: Collections[K], etag?: string) {
  const text = JSON.stringify(data, null, 2);
  if (usesBlob()) {
    const { put, head, BlobPreconditionFailedError } = await import("@vercel/blob");
    const pathname = "kobrat/data/" + key + ".json";
    const options = { access: "private", contentType: "application/json", addRandomSuffix: false } as const;
    if (!etag) {
      await put(pathname, text, { ...options, allowOverwrite: false });
      return;
    }
    // GET exposes an HTTP ETag, while Blob's write API uses the storage version.
    const version = etag.replace(/^(?:W\/)?"([^"]+)"$/, "$1");
    try {
      await put(pathname, text, { ...options, ifMatch: version });
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError)) throw error;
      // Never retry against a newer snapshot. Capture the storage version BEFORE
      // reading again so a concurrent edit still fails the conditional write.
      const metadata = await head(pathname);
      if (!metadata.etag || metadata.etag === version) throw error;
      const current = await readCollection(key);
      if (current.etag !== etag) throw error;
      await put(pathname, text, { ...options, ifMatch: metadata.etag });
    }
    return;
  }
  if (process.env.VERCEL) throw new Error("Missing Blob configuration");
  await fs.mkdir(path.dirname(files[key]), { recursive: true });
  await fs.writeFile(files[key], text, "utf8");
}

export async function serveCollection(key: Collection) {
  try {
    const { data } = await readCollection(key);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Data belum bisa dimuat." }, { status: 503 });
  }
}

export function storageError(error: unknown) {
  // Blob SDK subclasses can share the generic Error.name.
  const message = error instanceof Error ? error.message : "";
  if (error instanceof Error && (error.name === "BlobPreconditionFailedError" ||
      /precondition failed|etag mismatch|already exists/i.test(message))) {
    console.warn("Storage write conflict", /already exists/i.test(message) ? "exists" : "etag");
    return NextResponse.json({ error: "Data baru saja berubah. Muat ulang sebelum mengedit lagi." }, { status: 409 });
  }
  // Never log request bodies, credentials, blob URLs or profile values.
  const detail = message.startsWith("Vercel Blob:") || message === "Invalid storage response"
    ? message.replace(/https?:\S+|[\w.-]{24,}|Bearer\s+\S+/gi, "[redacted]").slice(0, 220)
    : "Storage request failed";
  console.error("Storage operation failed", error instanceof Error ? error.constructor.name : "Unknown", detail);
  return NextResponse.json({ error: "Penyimpanan belum tersedia. Periksa koneksi Vercel Blob." }, { status: 503 });
}
