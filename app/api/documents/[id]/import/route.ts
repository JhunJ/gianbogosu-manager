import { db } from "@/lib/db";
import { documents, blocks } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { parseMarkdown, parseJson } from "@/lib/export-import/parse";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const doc = await db.query.documents.findFirst({
    where: eq(documents.id, documentId),
  });
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

  const body = await request.json();
  const { format, content, mode } = body as {
    format: "md" | "markdown" | "json";
    content: string;
    mode?: "replace" | "merge";
  };
  if (!content || typeof content !== "string") {
    return NextResponse.json({ error: "content required" }, { status: 400 });
  }
  const parsed =
    format === "md" || format === "markdown" ? parseMarkdown(content) : parseJson(content);

  if (mode === "merge") {
    const existing = await db
      .select()
      .from(blocks)
      .where(eq(blocks.documentId, documentId))
      .orderBy(blocks.order);
    const maxOrder = existing.length ? Math.max(...existing.map((b) => b.order)) : -1;
    for (let i = 0; i < parsed.blocks.length; i++) {
      const b = parsed.blocks[i];
      await db.insert(blocks).values({
        id: createId(),
        documentId,
        type: b.type,
        content: b.content ?? {},
        order: maxOrder + 1 + i,
      });
    }
  } else {
    await db.delete(blocks).where(eq(blocks.documentId, documentId));
    for (let i = 0; i < parsed.blocks.length; i++) {
      const b = parsed.blocks[i];
      await db.insert(blocks).values({
        id: createId(),
        documentId,
        type: b.type,
        content: b.content ?? {},
        order: i,
      });
    }
  }
  if (parsed.title && parsed.title !== doc.title) {
    await db.update(documents).set({ title: parsed.title }).where(eq(documents.id, documentId));
  }
  const blocksList = await db
    .select()
    .from(blocks)
    .where(eq(blocks.documentId, documentId))
    .orderBy(blocks.order);
  return NextResponse.json({
    ok: true,
    title: parsed.title,
    blocks: blocksList,
  });
}
