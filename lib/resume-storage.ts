import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { BUNDLED_RESUME_FILE, RESUME_DOWNLOAD_NAME } from "./resume-config";

const bucket = process.env.RESUME_BUCKET?.trim();
const key = process.env.RESUME_OBJECT_KEY?.trim() || "portfolio/resume.pdf";
const accessKeyId = process.env.APP_AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.APP_AWS_SECRET_ACCESS_KEY;
const client = bucket ? new S3Client({
  region:process.env.APP_AWS_REGION ?? process.env.AWS_REGION ?? process.env.REGION ?? "us-east-1",
  maxAttempts:3,
  ...(accessKeyId && secretAccessKey ? { credentials:{ accessKeyId, secretAccessKey } } : {}),
}) : null;

function bundledPath() { return path.join(process.cwd(), "public", BUNDLED_RESUME_FILE); }
function missing(error: unknown) { return error instanceof Error && (error.name === "NoSuchKey" || error.name === "NotFound" || ("$metadata" in error && (error as { $metadata?:{ httpStatusCode?:number } }).$metadata?.httpStatusCode === 404)); }

export async function readResume() {
  if (client && bucket) {
    try {
      const output = await client.send(new GetObjectCommand({ Bucket:bucket, Key:key }));
      if (output.Body) return { bytes:await output.Body.transformToByteArray(), updatedAt:output.LastModified, etag:output.ETag, source:"s3" as const };
    } catch (error) {
      if (!missing(error)) console.error("[resume] Could not read the stored resume; using bundled fallback.", error);
    }
  }
  const [bytes, details] = await Promise.all([readFile(bundledPath()), stat(bundledPath())]);
  return { bytes:new Uint8Array(bytes), updatedAt:details.mtime, etag:undefined, source:"bundled" as const };
}

export async function resumeStatus() {
  if (client && bucket) {
    try {
      const output = await client.send(new HeadObjectCommand({ Bucket:bucket, Key:key }));
      return { configured:true, source:"s3", size:output.ContentLength ?? null, updatedAt:output.LastModified?.toISOString() ?? null, filename:RESUME_DOWNLOAD_NAME };
    } catch (error) {
      if (!missing(error) && !(error instanceof Error && "$metadata" in error && (error.$metadata as {httpStatusCode?:number}).httpStatusCode === 403)) throw error;
    }
  }
  const details = await stat(bundledPath());
  return { configured:Boolean(client && bucket), source:"bundled", size:details.size, updatedAt:details.mtime.toISOString(), filename:RESUME_DOWNLOAD_NAME };
}

export async function storeResume(bytes: Uint8Array) {
  if (!client || !bucket) throw new Error("Resume uploads require RESUME_BUCKET to be configured.");
  await client.send(new PutObjectCommand({
    Bucket:bucket, Key:key, Body:bytes, ContentType:"application/pdf",
    ContentDisposition:`inline; filename="${RESUME_DOWNLOAD_NAME}"`,
    CacheControl:"no-cache, max-age=0", ServerSideEncryption:"AES256",
    Metadata:{ uploadedBy:"portfolio-admin" },
  }));
  return resumeStatus();
}
