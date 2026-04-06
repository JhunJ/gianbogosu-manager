import { db } from "@/lib/db";
import { blocks } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const list = await db
    .select()
    .from(blocks)
    .where(eq(blocks.documentId, documentId))
    .orderBy(blocks.order);
  return NextResponse.json(list);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const body = await request.json();
  const { type, content, order } = body as {
    type: string;
    content?: unknown;
    order?: number;
  };
  if (!type?.trim()) {
    return NextResponse.json({ error: "type required" }, { status: 400 });
  }
  const id = createId();
  const existing = await db.select().from(blocks).where(eq(blocks.documentId, documentId));
  const orderVal = typeof order === "number" ? order : existing.length;
  await db.insert(blocks).values({
    id,
    documentId,
    type: type.trim(),
    content: content ?? (type === "paragraph" ? { text: "" } : {}),
    order: orderVal,
  });
  const block = await db.query.blocks.findFirst({
    where: (b, { eq: e }) => e(b.id, id),
  });
  return NextResponse.json(block);
}
