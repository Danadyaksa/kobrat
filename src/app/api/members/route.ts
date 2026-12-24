import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/admin";
import { readCollection, serveCollection, storageError, writeCollection } from "@/server/storage";

export async function GET() {
  return serveCollection("members");
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const body = await req.json();
    const { data, etag } = await readCollection("members");
    let currentMembers = data;

    if (Array.isArray(body)) {
      // Direct array replacement
      currentMembers = body;
    } else if (body?.id) {
      // Single member update
      const index = currentMembers.findIndex((m) => m.id === Number(body.id));
      if (index !== -1) {
        currentMembers[index] = {
          ...currentMembers[index],
          ...body,
          id: Number(body.id),
        };
      } else {
        currentMembers.push(body);
      }
    } else {
      return NextResponse.json(
        { error: "Invalid payload. Provide an array of members or an object with an 'id'." },
        { status: 400 }
      );
    }

    await writeCollection("members", currentMembers, etag);

    return NextResponse.json({
      success: true,
      members: currentMembers,
    });
  } catch (err) {
    return storageError(err);
  }
}
