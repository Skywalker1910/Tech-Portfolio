// Node-only ingestion boundary. Never import into UI or return these documents in an API.
import { readFile, realpath } from "node:fs/promises";
import { createHash } from "node:crypto";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, PORTFOLIO_TABLE } from "@/lib/dynamodb";
import type { KnowledgeDocument } from "./types";

export type EvidenceDocument = KnowledgeDocument & {
  visibility: "answer-safe";
  sources: Array<{ url: string; revision: string; paths: string[]; reviewedAt: string }>;
};
export type PrivateCorpus = { schemaVersion: 1; documents: EvidenceDocument[] };
const MAX_STORED_CORPUS_BYTES = 300_000;
const PUBLIC_ROUTES = new Set(["/", "/experience", "/projects", "/education", "/skills", "/contact", "/socials", "/arcade"]);

export function parsePrivateCorpus(value: unknown): PrivateCorpus {
  const corpus = value as PrivateCorpus;
  if (corpus?.schemaVersion !== 1 || !Array.isArray(corpus.documents) || !corpus.documents.length) throw new Error("Invalid private corpus");
  const ids = new Set<string>();
  for (const doc of corpus.documents) {
    if (!doc || !/^[a-z0-9-]+$/.test(doc.id) || ids.has(doc.id) || doc.visibility !== "answer-safe" || !PUBLIC_ROUTES.has(doc.route) || typeof doc.title !== "string" || !doc.title.trim()) throw new Error("Invalid or duplicate private document");
    ids.add(doc.id);
    if (!Array.isArray(doc.sources) || !doc.sources.length || doc.sources.some(s => typeof s.url !== "string" || !s.url.startsWith("https://") || !s.revision || !Array.isArray(s.paths) || !s.reviewedAt)) throw new Error("Missing source provenance");
    const headings = new Set<string>();
    if (!Array.isArray(doc.sections) || !doc.sections.length) throw new Error("Empty document");
    for (const section of doc.sections) {
      if (!section || typeof section.heading !== "string" || !section.heading.trim() || headings.has(section.heading) || typeof section.content !== "string" || !section.content.trim() || section.content.length > 50000) throw new Error("Invalid knowledge section");
      headings.add(section.heading);
      if (/-----BEGIN .*PRIVATE KEY-----|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}/.test(section.content)) throw new Error("Potential credential in evidence");
    }
  }
  return corpus;
}

export async function loadPrivateCorpus(path: string): Promise<PrivateCorpus> {
  const root = await realpath(resolve(process.cwd(), "private", "rag"));
  const file = await realpath(resolve(path));
  const rel = relative(root, file);
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error("Corpus must remain inside private/rag");
  const text = await readFile(file, "utf8");
  if (Buffer.byteLength(text) > 8_000_000) throw new Error("Corpus size limit exceeded");
  return parsePrivateCorpus(JSON.parse(text));
}

export function corpusDigest(corpus: PrivateCorpus) {
  return createHash("sha256").update(JSON.stringify(corpus)).digest("hex");
}

export function corpusRecord(corpus: PrivateCorpus) {
  const payload = JSON.stringify(corpus);
  if (Buffer.byteLength(payload) > MAX_STORED_CORPUS_BYTES) throw new Error("Private corpus exceeds the DynamoDB snapshot size limit");
  return { pk:"RAG_CORPUS", sk:corpusDigest(corpus), payload };
}

function approvedDocuments(corpus: PrivateCorpus, hash: string | undefined) {
  if (corpusDigest(corpus) !== hash) throw new Error("Private corpus revision is not approved for this runtime");
  return corpus.documents;
}

// A content hash identifies an immutable snapshot. Reuse successful loads in
// warm compute instances and allow the next request to retry a failed read.
let cached: { hash:string; documents:Promise<EvidenceDocument[]> } | undefined;
export async function configuredPrivateDocuments(): Promise<EvidenceDocument[]> {
  const hash = process.env.RAG_PRIVATE_CORPUS_SHA256;
  const path = process.env.RAG_PRIVATE_CORPUS_PATH;
  if (path) return approvedDocuments(await loadPrivateCorpus(path), hash);
  if (!hash) return [];
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("Invalid configured corpus hash");
  if (cached?.hash === hash) return cached.documents;
  const documents = docClient.send(new GetCommand({
    TableName:PORTFOLIO_TABLE, Key:{pk:"RAG_CORPUS",sk:hash}, ConsistentRead:true,
  }),{abortSignal:AbortSignal.timeout(5000)}).then(({Item})=>{
    if (typeof Item?.payload !== "string" || Buffer.byteLength(Item.payload) > MAX_STORED_CORPUS_BYTES) throw new Error("Approved corpus snapshot is unavailable");
    return approvedDocuments(parsePrivateCorpus(JSON.parse(Item.payload)),hash);
  }).catch((error:unknown)=>{
    if (cached?.hash === hash) cached = undefined;
    throw error;
  });
  cached = {hash, documents};
  return documents;
}
