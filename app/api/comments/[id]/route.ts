import { db } from "@/lib/db";
import { comments } from "@/lib/db/schema";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { body: commentBody } = body as { body?: string };
  if (commentBody !== undefined) {
    await db.update(comments).set({ body: String(commentBody).trim() }).where(eq(comments.id, id));
  }
  const comment = await db.query.comments.findFirst({
    where: eq(comments.id, id),
  });
  return NextResponse.json(comment);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(comments).where(eq(comments.id, id));
  return NextResponse.json({ ok: true });
}
