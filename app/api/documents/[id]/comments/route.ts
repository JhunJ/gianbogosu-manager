import { db } from "@/lib/db";
import { comments } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const blockId = request.nextUrl.searchParams.get("blockId");
  const list = blockId
    ? await db
        .select()
        .from(comments)
        .where(and(eq(comments.documentId, documentId), eq(comments.blockId, blockId)))
    : await db.select().from(comments).where(eq(comments.documentId, documentId));
  const sorted = [...list].sort(
    (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)
  );
  return NextResponse.json(sorted);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await params;
  const body = await request.json();
  const { blockId, author, body: commentBody } = body as {
    blockId?: string | null;
    author: string;
    body: string;
  };
  if (!commentBody?.trim()) {
    return NextResponse.json({ error: "body required" }, { status: 400 });
  }
  const id = createId();
  await db.insert(comments).values({
    id,
    documentId,
    blockId: blockId ?? null,
    author: (author || "익명").trim(),
    body: commentBody.trim(),
    createdAt: new Date(),
  });
  const comment = await db.query.comments.findFirst({
    where: (c, { eq: e }) => e(c.id, id),
  });
  return NextResponse.json(comment);
}
