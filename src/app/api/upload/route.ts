import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { requireAdmin, usesBlob } from "@/server/admin";
import { storageError } from "@/server/storage";
import sharp from "sharp";

function imageFormat(bytes: Buffer) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return ["jpg", "image/jpeg"];
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return ["png", "image/png"];
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return ["webp", "image/webp"];
  }
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || !file.size) {
      return NextResponse.json({ error: "Pilih foto terlebih dahulu." }, { status: 400 });
    }
    const input = Buffer.from(await file.arrayBuffer());
    const format = imageFormat(input);
    if (!format) {
      return NextResponse.json({ error: "Gunakan file JPG, PNG, atau WebP." }, { status: 415 });
    }
    let bytes: Buffer;
    try {
      const image = sharp(input, { limitInputPixels: 64000000 });
      const { width, height } = await image.metadata();
      // Keep browser-encoded WebP intact to avoid a second lossy encode.
      bytes = format[0] === "webp" && Math.max(width, height) <= 2400
        ? input
        : await image.autoOrient()
            .resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 84 }).toBuffer();
    } catch {
      return NextResponse.json({ error: "Foto rusak atau resolusinya terlalu besar." }, { status: 422 });
    }
    const contentType = "image/webp";
    const fileName = randomUUID() + ".webp";
    if (usesBlob()) {
      const { put } = await import("@vercel/blob");
      await put("kobrat/photos/" + fileName, bytes, {
        access: "private", contentType, addRandomSuffix: false,
      });
      return NextResponse.json({ success: true, url: "/api/photos/" + fileName, fileName });
    }

    const dir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, fileName), bytes, { flag: "wx" });
    return NextResponse.json({ success: true, url: "/uploads/" + fileName, fileName });
  } catch (err) {
    return storageError(err);
  }
}
