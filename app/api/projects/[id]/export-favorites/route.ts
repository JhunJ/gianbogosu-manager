import { db } from "@/lib/db";
import { documents, blocks } from "@/lib/db/schema";
import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import {
  summaryPageToHtml,
  buildFullExportHtml,
  type BlockExport,
  type SummaryViewSettingsExport,
} from "@/lib/summary-format/summary-to-html";
import { buildDocxDocument } from "@/lib/summary-format/summary-to-docx";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await params;
  let body: {
    docIds?: string[];
    format?: "html" | "docx";
    viewSettings?: SummaryViewSettingsExport;
    paperSize?: "A4" | "A3";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const docIds = Array.isArray(body.docIds) ? body.docIds : [];
  const format = body.format === "docx" ? "docx" : "html";
  const viewSettings = body.viewSettings ?? {};
  const paperSize = body.paperSize === "A3" ? "A3" : "A4";

  if (docIds.length === 0) {
    return NextResponse.json({ error: "docIds is required and must be a non-empty array" }, { status: 400 });
  }

  const project = await db.query.projects.findFirst({
    where: (p, { eq: e }) => e(p.id, projectId),
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const docsList = await db
    .select()
    .from(documents)
    .where(inArray(documents.id, docIds));
  const projectDocs = docsList.filter((d) => d.projectId === projectId);
  if (projectDocs.length === 0) {
    return NextResponse.json({ error: "No documents found in this project" }, { status: 404 });
  }

  const orderMap = new Map(docIds.map((id, i) => [id, i]));
  const sortedDocs = [...projectDocs].sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));

  const docIdsToFetch = sortedDocs.map((d) => d.id);
  const blocksList = await db
    .select()
    .from(blocks)
    .where(inArray(blocks.documentId, docIdsToFetch))
    .orderBy(blocks.order);

  const blocksByDoc = new Map<string, BlockExport[]>();
  for (const b of blocksList) {
    const list = blocksByDoc.get(b.documentId) ?? [];
    list.push({
      id: b.id,
      type: b.type,
      content: b.content,
      order: b.order,
    });
    blocksByDoc.set(b.documentId, list);
  }

  if (format === "html") {
    const pagesHtml: string[] = [];
    for (let i = 0; i < sortedDocs.length; i++) {
      const doc = sortedDocs[i];
      const docBlocks = blocksByDoc.get(doc.id) ?? [];
      const isFirst = doc.templateId === "summary" || (doc.order ?? 9999) === 0;
      const pageType = isFirst ? "first" : "body";
      const pageNumber = i + 1;
      const html = summaryPageToHtml(
        doc.title,
        docBlocks,
        viewSettings,
        pageType,
        pageNumber
      );
      pagesHtml.push(html);
    }
    const fullHtml = "\uFEFF" + buildFullExportHtml(pagesHtml, paperSize);
    const filename = encodeURIComponent(`${project.title}_즐겨찾기.html`);
    return new NextResponse(fullHtml, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
      },
    });
  }

  if (format === "docx") {
    const docsForDocx = sortedDocs.map((doc) => ({
      title: doc.title,
      blocks: blocksByDoc.get(doc.id) ?? [],
    }));
    const docxBuffer = await buildDocxDocument(docsForDocx, viewSettings);
    const filename = encodeURIComponent(`${project.title}_즐겨찾기.docx`);
    return new NextResponse(new Uint8Array(docxBuffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
      },
    });
  }

  return NextResponse.json({ error: "Unsupported format" }, { status: 400 });
}
