import { usesBlob } from "@/server/admin";

// Only generated image names are public. Never accept an arbitrary Blob URL or path.
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!usesBlob() || !/^[a-f0-9-]{36}\.(jpg|webp|png)$/.test(name)) {
    return new Response(null, { status: 404 });
  }
  try {
    const { get } = await import("@vercel/blob");
    const photo = await get("kobrat/photos/" + name, { access: "private" });
    if (!photo || photo.statusCode !== 200 || !["image/jpeg","image/png","image/webp"].includes(photo.blob.contentType)) {
      return new Response(null, { status: 404 });
    }
    return new Response(photo.stream, {
      headers: {
        "Content-Type": photo.blob.contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
