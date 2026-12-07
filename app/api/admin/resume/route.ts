import { NextRequest, NextResponse } from "next/server";
import { isValidAdminRequest } from "@/lib/adminAuth";
import { resumeStatus, storeResume } from "@/lib/resume-storage";
import { MAX_RESUME_BYTES, validateResumeUpload } from "@/lib/resume-config";
import { readBoundedBody } from "@/lib/bounded-request";

const noStore = { "Cache-Control":"no-store" };

export async function GET(req: NextRequest) {
  if (!await isValidAdminRequest(req)) return NextResponse.json({ error:"Unauthorized" }, { status:401, headers:noStore });
  try { return NextResponse.json(await resumeStatus(), { headers:noStore }); }
  catch (error) { console.error("[resume] Could not read resume status.", error); return NextResponse.json({ error:"Could not read resume status." }, { status:503, headers:noStore }); }
}

export async function POST(req: NextRequest) {
  if (!await isValidAdminRequest(req)) return NextResponse.json({ error:"Unauthorized" }, { status:401, headers:noStore });
  try {
    const bounded = await readBoundedBody(req, MAX_RESUME_BYTES+16384);
    const form = await new Response(new Uint8Array(bounded),{headers:{"Content-Type":req.headers.get("content-type") ?? ""}}).formData();
    const file = form.get("resume");
    if (!(file instanceof File)) return NextResponse.json({ error:"Select a PDF to upload." }, { status:400, headers:noStore });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const validationError = validateResumeUpload({ name:file.name, type:file.type, size:file.size, header:bytes.slice(0, 5) });
    if (validationError) return NextResponse.json({ error:validationError }, { status:400, headers:noStore });
    return NextResponse.json(await storeResume(bytes), { headers:noStore });
  } catch (error) {
    if (error instanceof RangeError) return NextResponse.json({error:"Upload too large."},{status:413,headers:noStore});
    console.error("[resume] Upload failed.", error);
    const message = error instanceof Error && error.message.includes("RESUME_BUCKET") ? error.message : "Resume upload failed.";
    return NextResponse.json({ error:message }, { status:503, headers:noStore });
  }
}
