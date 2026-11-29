import { NextRequest, NextResponse } from "next/server";
import { isValidAdminRequest } from "@/lib/adminAuth";
import { resumeStatus, storeResume } from "@/lib/resume-storage";
import { validateResumeUpload } from "@/lib/resume-config";

const noStore = { "Cache-Control":"no-store" };

export async function GET(req: NextRequest) {
  if (!isValidAdminRequest(req)) return NextResponse.json({ error:"Unauthorized" }, { status:401, headers:noStore });
  try { return NextResponse.json(await resumeStatus(), { headers:noStore }); }
  catch (error) { console.error("[resume] Could not read resume status.", error); return NextResponse.json({ error:"Could not read resume status." }, { status:503, headers:noStore }); }
}

export async function POST(req: NextRequest) {
  if (!isValidAdminRequest(req)) return NextResponse.json({ error:"Unauthorized" }, { status:401, headers:noStore });
  try {
    const form = await req.formData();
    const file = form.get("resume");
    if (!(file instanceof File)) return NextResponse.json({ error:"Select a PDF to upload." }, { status:400, headers:noStore });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const validationError = validateResumeUpload({ name:file.name, type:file.type, size:file.size, header:bytes.slice(0, 5) });
    if (validationError) return NextResponse.json({ error:validationError }, { status:400, headers:noStore });
    return NextResponse.json(await storeResume(bytes), { headers:noStore });
  } catch (error) {
    console.error("[resume] Upload failed.", error);
    const message = error instanceof Error && error.message.includes("RESUME_BUCKET") ? error.message : "Resume upload failed.";
    return NextResponse.json({ error:message }, { status:503, headers:noStore });
  }
}
