import { diagramExamples } from "@/lib/templates";
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    diagramExamples.map((e) => ({ id: e.id, name: e.name, type: e.type, content: e.content }))
  );
}
