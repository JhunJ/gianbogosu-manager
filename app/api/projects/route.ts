import { db } from "@/lib/db";
import { projects, documents, blocks } from "@/lib/db/schema";
import { createId } from "@/lib/id";
import { getTemplateById } from "@/lib/templates";
import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";

export async function GET() {
  const list = await db.select().from(projects).orderBy(desc(projects.createdAt));
  return NextResponse.json(list);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { title, templateId } = body as { title: string; templateId?: string };
  if (!title?.trim()) {
    return NextResponse.json({ error: "title required" }, { status: 400 });
  }
  const id = createId();
  await db.insert(projects).values({
    id,
    title: title.trim(),
    createdAt: new Date(),
  });

  const template = templateId ? getTemplateById(templateId) : null;
  if (template) {
    for (let docIndex = 0; docIndex < template.documents.length; docIndex++) {
      const docSeed = template.documents[docIndex];
      const docId = createId();
      await db.insert(documents).values({
        id: docId,
        projectId: id,
        title: docSeed.title,
        order: docIndex,
      });
      for (let blockIndex = 0; blockIndex < docSeed.blocks.length; blockIndex++) {
        const b = docSeed.blocks[blockIndex];
        await db.insert(blocks).values({
          id: createId(),
          documentId: docId,
          type: b.type,
          content: b.content ?? {},
          order: blockIndex,
        });
      }
    }
  }

  const project = await db.query.projects.findFirst({
    where: (p, { eq }) => eq(p.id, id),
  });
  return NextResponse.json(project);
}
