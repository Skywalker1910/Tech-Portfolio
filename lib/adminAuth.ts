import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { DeleteCommand, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { NextRequest } from "next/server";
import { docClient, PORTFOLIO_TABLE } from "./dynamodb";

export const ADMIN_SESSION_COOKIE = "portfolio_admin_session";
export const adminCookieOptions = { httpOnly:true, sameSite:"strict" as const, secure:process.env.NODE_ENV === "production", path:"/", maxAge:3600 };
const digest = (text:string) => createHash("sha256").update(text).digest();

export function isValidAdminKey(key:unknown) {
  const expected = process.env.ADMIN_KEY;
  return !!expected && typeof key === "string" && timingSafeEqual(digest(key), digest(expected));
}

// Only the mTLS gateway holds this independent random secret. It overwrites
// both headers after TLS certificate validation on every proxied request.
export function approvedDevice(headers:Pick<Headers,"get">) {
  const secret = process.env.ADMIN_GATEWAY_SECRET;
  const fingerprint = headers.get("x-admin-device")?.toLowerCase();
  if (!secret || secret.length < 32 || !fingerprint || !/^[a-f0-9]{64}$/.test(fingerprint)) return null;
  if (!timingSafeEqual(digest(secret), digest(headers.get("x-admin-gateway") ?? ""))) return null;
  const devices = process.env.ADMIN_DEVICE_FINGERPRINTS?.toLowerCase().split(",").map(id=>id.trim());
  return devices?.includes(fingerprint) ? fingerprint : null;
}

function sessionKey(token:string) { return {pk:"ADMIN_SESSION", sk:digest(token).toString("hex")}; }

export async function createAdminSessionToken(device:string) {
  const token = randomBytes(32).toString("hex");
  await docClient.send(new PutCommand({TableName:PORTFOLIO_TABLE, Item:{...sessionKey(token), device, expiresAt:Math.floor(Date.now()/1000)+adminCookieOptions.maxAge}}));
  return token;
}

export async function isValidAdminRequest(req:NextRequest) {
  const device = approvedDevice(req.headers);
  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!device || !token || !/^[a-f0-9]{64}$/.test(token)) return false;
  try {
    const { Item } = await docClient.send(new GetCommand({TableName:PORTFOLIO_TABLE, Key:sessionKey(token), ConsistentRead:true}));
    return Item?.device === device && Item.expiresAt > Date.now()/1000;
  } catch { return false; }
}

export async function revokeAdminSession(req:NextRequest) {
  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (approvedDevice(req.headers) && token && /^[a-f0-9]{64}$/.test(token))
    await docClient.send(new DeleteCommand({TableName:PORTFOLIO_TABLE,Key:sessionKey(token)}));
}
