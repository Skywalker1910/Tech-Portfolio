import { createHmac, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { sanitizeAnalyticsId } from "./analytics";

// Namespace client-generated identifiers to a browser-held secret. A raw
// visitor UUID from a contact body is insufficient to link another journey.
const cookieName = process.env.NODE_ENV==="production" ? "__Host-portfolio_measurement" : "portfolio_measurement";
export function browserBinding(req:NextRequest) {
  const value=req.cookies.get(cookieName)?.value;
  return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}
export function newBinding() { return randomBytes(32).toString("hex"); }
export function bindId(binding:string|undefined, value:unknown) {
  const id=sanitizeAnalyticsId(value);
  if(!binding || !id) return null;
  const hex=createHmac("sha256",binding).update(id).digest("hex");
  return [hex.slice(0,8),hex.slice(8,12),"4"+hex.slice(13,16),"8"+hex.slice(17,20),hex.slice(20,32)].join("-");
}
export function issueBinding(res:NextResponse, binding:string, enhanced:boolean) {
  res.cookies.set(cookieName,binding,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",...(enhanced?{maxAge:180*86400}:{})});
  return res;
}
