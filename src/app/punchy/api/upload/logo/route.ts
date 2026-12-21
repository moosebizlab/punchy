import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth";
import { assertCsrf } from "@/lib/csrf";
import { storeLogo } from "@/lib/storage";

const MAX = 2 * 1024 * 1024;

export async function POST(request: Request) {
  try { await requireOwner(); } catch { return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }); }
  const form = await request.formData();
  try { await assertCsrf(request.method, form.get("csrf")?.toString()); }
  catch { return NextResponse.json({ error: "CSRF" }, { status: 403 }); }
  const file = form.get("logo");
  if (!(file instanceof File)) return NextResponse.json({ error: "NO_FILE" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "TOO_LARGE" }, { status: 400 });
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return NextResponse.json({ error: "TYPE" }, { status: 400 });
  const url = await storeLogo((await requireOwner()).businessId, Buffer.from(await file.arrayBuffer()), file.type);
  return NextResponse.json({ url });
}
