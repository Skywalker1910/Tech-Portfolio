import { NextResponse } from "next/server";
import { readResume } from "@/lib/resume-storage";
import { RESUME_DOWNLOAD_NAME } from "@/lib/resume-config";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const resume = await readResume();
    return new NextResponse(resume.bytes as BodyInit, { status:200, headers:{
      "Content-Type":"application/pdf",
      "Content-Disposition":`inline; filename="${RESUME_DOWNLOAD_NAME}"`,
      "Cache-Control":"no-cache, max-age=0, must-revalidate",
      "X-Content-Type-Options":"nosniff",
    }});
  } catch (error) {
    console.error("[resume] Resume is unavailable.", error);
    return NextResponse.json({ error:"Resume is temporarily unavailable." }, { status:503, headers:{ "Cache-Control":"no-store" } });
  }
}
