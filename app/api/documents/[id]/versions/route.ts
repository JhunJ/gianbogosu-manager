import { db } from "@/lib/db";
import { versions, blocks } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { NextRequest, NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const list = await db
    .select()
    .from(versions)
    .where(eq(versions.documentId, documentId))
    .orderBy(desc(versions.createdAt));
  return NextResponse.json(list);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const body = await request.json().catch(() => ({}));
  const { memo } = body as { memo?: string };

  const blocksList = await db
    .select()
    .from(blocks)
    .where(eq(blocks.documentId, documentId))
    .orderBy(blocks.order);
  const snapshot = blocksList.map((b) => ({
    id: b.id,
    type: b.type,
    content: b.content,
    order: b.order,
  }));

  const versionId = createId();
  await db.insert(versions).values({
    id: versionId,
    documentId,
    snapshot: JSON.stringify(snapshot),
    memo: memo?.trim() ?? null,
    createdAt: new Date(),
  });
  const version = await db.query.versions.findFirst({
    where: (v, { eq: e }) => e(v.id, versionId),
  });
  return NextResponse.json(version);
}
