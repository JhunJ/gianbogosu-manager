import { templates } from "@/lib/templates";
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    templates.map((t) => ({ id: t.id, name: t.name }))
  );
}
