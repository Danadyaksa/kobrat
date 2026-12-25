import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/admin";
import { readCollection, serveCollection, storageError, writeCollection } from "@/server/storage";
import type { Moment } from "@/data/moments";

async function sanitizeMomentsMembers(momentsList: Moment[]): Promise<Moment[]> {
  const { data: membersList } = await readCollection("members");
  const validSlugs = new Set<string>();
  for (const m of membersList) {
    const src = (m.nickname || m.name || "").trim().toLowerCase();
    const slug = src.replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");
    if (slug) validSlugs.add(slug);
    if (m.nickname) validSlugs.add(m.nickname.trim().toLowerCase());
  }
  return momentsList.map((m) => {
    const cleaned = Array.isArray(m.members)
      ? Array.from(
          new Set(
            m.members
              .map((s) => s.toLowerCase().trim())
              .filter((s) => validSlugs.has(s))
          )
        )
      : [];
    return { ...m, members: cleaned };
  });
}

export async function GET() {
  return serveCollection("moments");
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const body = await req.json();
    const { data, etag } = await readCollection("moments");
    let currentMoments = data;

    // Zero is reserved for a new archive entry. Allocate the ID from the
    // same version we conditionally write, without touching existing cards.
    if (body?.id === 0) {
      if (typeof body.title !== "string" || !body.title.trim() ||
          typeof body.image !== "string" ||
          !/^\/(?:api\/photos|uploads)\/[a-f0-9-]{36}\.webp$/.test(body.image)) {
        return NextResponse.json({ error: "Pilih foto dan isi judul momen." }, { status: 400 });
      }
      const id = data.reduce((max, item) => Math.max(max, item.id), 0) + 1;
      const [created] = await sanitizeMomentsMembers([{
        ...body, id, title: body.title.trim(), highlightSlot: null, featured: false,
      }]);
      const moments = [...data, created];
      await writeCollection("moments", moments, etag);
      return NextResponse.json({ success: true, moments }, { status: 201 });
    }

    if (Array.isArray(body)) {
      // Direct array replacement
      currentMoments = body;
    } else if (body && body.id) {
      // Single moment update
      const index = currentMoments.findIndex((m) => m.id === Number(body.id));
      if (index !== -1) {
        // If this moment is being assigned a highlightSlot (1, 2, or 3),
        // clear that slot from any other moment to avoid conflict
        if (body.highlightSlot) {
          currentMoments = currentMoments.map((m) =>
            m.id !== Number(body.id) && m.highlightSlot === body.highlightSlot
              ? { ...m, highlightSlot: null }
              : m
          );
        }

        currentMoments[index] = {
          ...currentMoments[index],
          ...body,
          id: Number(body.id),
        };
      } else {
        currentMoments.push(body);
      }
    } else {
      return NextResponse.json(
        { error: "Invalid payload. Provide an array of moments or an object with an 'id'." },
        { status: 400 }
      );
    }

    // Sanitize member tags against actual members
    currentMoments = await sanitizeMomentsMembers(currentMoments);

    await writeCollection("moments", currentMoments, etag);

    return NextResponse.json({
      success: true,
      moments: currentMoments,
    });
  } catch (err) {
    return storageError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(req.url);
    const idParam = searchParams.get("id");
    let targetId: number | null = idParam ? Number(idParam) : null;

    if (!targetId) {
      try {
        const body = await req.json();
        if (body && body.id) targetId = Number(body.id);
      } catch {
        // ignore JSON parse error if body empty
      }
    }

    if (!targetId) {
      return NextResponse.json(
        { error: "Missing moment id to delete" },
        { status: 400 }
      );
    }

    const { data: currentMoments, etag } = await readCollection("moments");
    const initialLength = currentMoments.length;
    const filtered = currentMoments.filter((m) => m.id !== targetId);

    if (filtered.length === initialLength) {
      return NextResponse.json(
        { error: "Moment not found" },
        { status: 404 }
      );
    }

    await writeCollection("moments", filtered, etag);

    return NextResponse.json({
      success: true,
      deletedId: targetId,
      moments: filtered,
    });
  } catch (err) {
    return storageError(err);
  }
}
