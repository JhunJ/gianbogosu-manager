import { runMigrations } from "@/lib/db/migrate";
import { NextResponse } from "next/server";

export async function POST() {
  try {
    runMigrations();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
