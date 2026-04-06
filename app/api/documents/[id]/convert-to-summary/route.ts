import { db } from "@/lib/db";
import { documents, blocks } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { parseFreeformToSummary } from "@/lib/summary-format/parse-freeform";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const body = await request.json();
  const { freeformText } = body as { freeformText: string };
  if (typeof freeformText !== "string") {
    return NextResponse.json({ error: "freeformText required" }, { status: 400 });
  }

  const doc = await db.query.documents.findFirst({
    where: eq(documents.id, documentId),
  });
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

  const { title, blocks: summaryBlocks } = parseFreeformToSummary(freeformText);

  await db.delete(blocks).where(eq(blocks.documentId, documentId));
  for (let i = 0; i < summaryBlocks.length; i++) {
    const b = summaryBlocks[i];
    await db.insert(blocks).values({
      id: createId(),
      documentId,
      type: b.type,
      content: b.content ?? {},
      order: i,
    });
  }
  await db.update(documents).set({ title }).where(eq(documents.id, documentId));

  const blocksList = await db
    .select()
    .from(blocks)
    .where(eq(blocks.documentId, documentId))
    .orderBy(blocks.order);
  return NextResponse.json({ ok: true, title, blocks: blocksList });
}
