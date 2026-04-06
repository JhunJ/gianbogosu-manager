import { db } from "@/lib/db";
import { documents, blocks } from "@/lib/db/schema";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { serializeToMarkdown, serializeToJson } from "@/lib/export-import/serialize";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const format = request.nextUrl.searchParams.get("format") || "json";
  const doc = await db.query.documents.findFirst({
    where: eq(documents.id, id),
  });
  if (!doc) return NextResponse.json(null, { status: 404 });
  const blocksList = await db
    .select()
    .from(blocks)
    .where(eq(blocks.documentId, id))
    .orderBy(blocks.order);
  const exportBlocks = blocksList.map((b) => ({
    type: b.type,
    content: b.content,
    order: b.order,
  }));

  if (format === "md" || format === "markdown") {
    const body = serializeToMarkdown(doc.title, exportBlocks);
    return new NextResponse(body, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.title)}.md"`,
      },
    });
  }
  const body = serializeToJson(doc.title, exportBlocks);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.title)}.json"`,
    },
  });
}
