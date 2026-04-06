import { db } from "@/lib/db";
import { blocks } from "@/lib/db/schema";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { type, content, order } = body as {
    type?: string;
    content?: unknown;
    order?: number;
  };
  const updates: { type?: string; content?: unknown; order?: number } = {};
  if (type !== undefined) updates.type = type;
  if (content !== undefined) updates.content = content;
  if (order !== undefined) updates.order = order;
  if (Object.keys(updates).length) {
    await db.update(blocks).set(updates).where(eq(blocks.id, id));
  }
  const block = await db.query.blocks.findFirst({
    where: eq(blocks.id, id),
  });
  return NextResponse.json(block);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(blocks).where(eq(blocks.id, id));
  return NextResponse.json({ ok: true });
}
