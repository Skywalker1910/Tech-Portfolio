import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, adminCookieOptions, createAdminSessionToken, isValidAdminKey, isValidAdminRequest } from "@/lib/adminAuth";
import { approvedDevice, revokeAdminSession } from "@/lib/adminAuth";
import { reserveRequest } from "@/lib/request-quota";
import { readBoundedBody } from "@/lib/bounded-request";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authenticated = await isValidAdminRequest(req);
  return NextResponse.json({ authenticated }, { status:authenticated ? 200 : 401 });
}

export async function POST(req: NextRequest) {
  const device = approvedDevice(req.headers);
  if (!device) return NextResponse.json({error:"Device unavailable."},{status:403});
  const denied = await reserveRequest("login:"+device, 5, 900);
  if (denied) return denied;
  let key = "";
  try { key = JSON.parse((await readBoundedBody(req,4096)).toString()).key; } catch {}
  if (!isValidAdminKey(key)) {
    return NextResponse.json({ error:"Invalid admin key." }, { status:401 });
  }
  const response = NextResponse.json({ authenticated:true });
  response.cookies.set(ADMIN_SESSION_COOKIE, await createAdminSessionToken(device), adminCookieOptions);
  return response;
}

export async function DELETE(req:NextRequest) {
  await revokeAdminSession(req);
  const response = NextResponse.json({ authenticated:false });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", { ...adminCookieOptions, maxAge:0 });
  return response;
}
