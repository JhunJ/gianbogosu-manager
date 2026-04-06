import { db } from "@/lib/db";
import { documents, blocks, templates } from "@/lib/db/schema";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

async function ensureTemplateExists(templateId: string) {
  if (!templateId) return;
  const exists = await db.query.templates.findFirst({
    where: (t, { eq: e }) => e(t.id, templateId),
  });
  if (exists) return;
  await db.insert(templates).values({
    id: templateId,
    name: templateId === "summary" ? "첫페이지 템플릿" : templateId === "detail" ? "본문 페이지 템플릿" : templateId,
    schema: {},
  });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const doc = await db.query.documents.findFirst({
    where: eq(documents.id, id),
  });
  if (!doc) return NextResponse.json(null, { status: 404 });
  const blocksList = await db
    .select()
    .from(blocks)
    .where(eq(blocks.documentId, id))
    .orderBy(blocks.order);
  return NextResponse.json({ ...doc, blocks: blocksList });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { title, order, templateId } = body as {
    title?: string;
    order?: number;
    templateId?: "summary" | "detail" | null;
  };
  const updates: { title?: string; order?: number; templateId?: string | null } = {};
  if (title !== undefined) updates.title = String(title).trim();
  if (order !== undefined) updates.order = order;
  if (templateId !== undefined) {
    if (templateId) await ensureTemplateExists(templateId);
    updates.templateId = templateId;
  }
  if (Object.keys(updates).length) {
    await db.update(documents).set(updates).where(eq(documents.id, id));
  }
  const doc = await db.query.documents.findFirst({
    where: eq(documents.id, id),
  });
  return NextResponse.json(doc);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await db.delete(documents).where(eq(documents.id, id));
  return NextResponse.json({ ok: true });
}
