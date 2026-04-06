import { db } from "@/lib/db";
import { blocks, versions } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const body = await request.json();
  const { versionId } = body as { versionId: string };
  if (!versionId) {
    return NextResponse.json({ error: "versionId required" }, { status: 400 });
  }
  const version = await db.query.versions.findFirst({
    where: eq(versions.id, versionId),
  });
  if (!version || version.documentId !== documentId) {
    return NextResponse.json({ error: "Version not found" }, { status: 404 });
  }
  const snapshot = (typeof version.snapshot === "string"
    ? JSON.parse(version.snapshot)
    : version.snapshot) as { id: string; type: string; content: unknown; order: number }[];

  await db.delete(blocks).where(eq(blocks.documentId, documentId));
  for (let i = 0; i < snapshot.length; i++) {
    const item = snapshot[i];
    await db.insert(blocks).values({
      id: createId(),
      documentId,
      type: item.type,
      content: item.content ?? {},
      order: i,
    });
  }
  const blocksList = await db
    .select()
    .from(blocks)
    .where(eq(blocks.documentId, documentId))
    .orderBy(blocks.order);
  return NextResponse.json({ ok: true, blocks: blocksList });
}
