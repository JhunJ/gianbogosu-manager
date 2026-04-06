import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { templates } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { blocks } from "@/lib/db/schema";
import { getDocumentTemplateById } from "@/lib/templates";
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
  const { id: projectId } = await params;
  const list = await db
    .select()
    .from(documents)
    .where(eq(documents.projectId, projectId))
    .orderBy(documents.order);
  return NextResponse.json(list);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const body = await request.json();
    const { title, templateId, order, cloneFromDocumentId } = body as {
      title?: string;
      templateId?: string;
      order?: number;
      cloneFromDocumentId?: string;
    };

    const template = templateId ? getDocumentTemplateById(templateId) : null;

    if (cloneFromDocumentId) {
      const source = await db.query.documents.findFirst({
        where: (d, { and, eq: e }) => and(e(d.id, cloneFromDocumentId), e(d.projectId, projectId)),
      });
      if (!source) {
        return NextResponse.json({ error: "source document not found" }, { status: 404 });
      }

      const id = createId();
      const existing = await db.select().from(documents).where(eq(documents.projectId, projectId));
      const orderVal = typeof order === "number" ? order : existing.length;
      const nextTitle = title?.trim() ? title.trim() : `${source.title} (복제)`;
      const sourceTemplateId = source.templateId ?? null;
      if (sourceTemplateId) await ensureTemplateExists(sourceTemplateId);

      await db.insert(documents).values({
        id,
        projectId,
        title: nextTitle,
        templateId: sourceTemplateId,
        order: orderVal,
      });

      const sourceBlocks = await db
        .select()
        .from(blocks)
        .where(eq(blocks.documentId, cloneFromDocumentId))
        .orderBy(blocks.order);
      for (const b of sourceBlocks) {
        await db.insert(blocks).values({
          id: createId(),
          documentId: id,
          type: b.type,
          content: b.content ?? {},
          order: b.order,
        });
      }

      const created = await db.query.documents.findFirst({
        where: (d, { eq: e }) => e(d.id, id),
      });
      return NextResponse.json(created);
    }

    const trimmedTitle = title?.trim() ?? "";
    const finalTitle = trimmedTitle || template?.defaultTitle || "";
    if (!finalTitle) {
      return NextResponse.json({ error: "title required" }, { status: 400 });
    }
    const id = createId();
    const existing = await db.select().from(documents).where(eq(documents.projectId, projectId));
    const orderVal = typeof order === "number" ? order : existing.length;
    if (templateId) await ensureTemplateExists(templateId);
    await db.insert(documents).values({
      id,
      projectId,
      title: finalTitle,
      templateId: templateId ?? null,
      order: orderVal,
    });

    if (template) {
      for (let blockIndex = 0; blockIndex < template.blocks.length; blockIndex++) {
        const b = template.blocks[blockIndex];
        await db.insert(blocks).values({
          id: createId(),
          documentId: id,
          type: b.type,
          content: b.content ?? {},
          order: blockIndex,
        });
      }
    }

    const doc = await db.query.documents.findFirst({
      where: (d, { eq: e }) => e(d.id, id),
    });
    return NextResponse.json(doc);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "failed to create document", message: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
