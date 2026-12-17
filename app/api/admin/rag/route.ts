import { NextRequest, NextResponse } from "next/server";
import { isValidAdminRequest } from "@/lib/adminAuth";
import { getRagRuntimeSettings, getRagStatus, saveRagRuntimeSettings, saveRagStatus } from "@/lib/content/repository";
import { effectiveRagSettings, getEmbeddingConfig, getRagConfig } from "@/lib/rag/config";
import { countIndexedVectors, indexPortfolioKnowledge } from "@/lib/rag/indexing";
import { syncSourceControlledProfile } from "@/lib/content/profile-sync";
import { boundedInteger } from "@/lib/rag/policy";
import { isRankingStrategy } from "@/lib/rag/ranking";
import { buildCurrentPortfolioChunks } from "@/lib/rag/live-knowledge";
import { verifyEvaluationIndex } from "@/lib/rag/evaluation-live";
import { acquireRagPublishLease, releaseRagPublishLease } from "@/lib/rag/publish-lease";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const unauthorized = () => NextResponse.json({ error:"Unauthorized" }, { status:401 });
const privateHash = () => process.env.RAG_PRIVATE_CORPUS_SHA256 || null;
const originAllowed = (req:NextRequest) => {
  const origin = req.headers.get("origin");
  return !origin || origin === (process.env.ADMIN_ORIGIN || new URL(req.url).origin);
};

export async function GET(req: NextRequest) {
  if (!await isValidAdminRequest(req)) return unauthorized();
  const env = getRagConfig(); const embedding = getEmbeddingConfig(); const runtime = await getRagRuntimeSettings();
  let vectors:number | null = null; let connection:"connected" | "unconfigured" | "error" = env.vectorBucketName ? "connected" : "unconfigured";
  if (env.vectorBucketName) { try { vectors = await countIndexedVectors(); } catch { connection = "error"; } }
  const lastSync = await getRagStatus();
  return NextResponse.json({
    settings:effectiveRagSettings(runtime),
    infrastructure:{connection,index:env.indexName,embeddingModel:embedding.model,dimensions:embedding.dimensions,vectors,
      corpusHash:privateHash(),rerankerConfigured:Boolean(process.env.RAG_RERANK_URL)},
    lastSync:lastSync?.index===env.indexName ? lastSync : null,
  });
}

export async function PATCH(req: NextRequest) {
  if (!await isValidAdminRequest(req)) return unauthorized();
  if (!originAllowed(req)) return NextResponse.json({error:"Cross-origin request forbidden."},{status:403});
  const body = await req.json().catch(() => null);
  if (!body || typeof body.enabled!=="boolean" || !["fixed","adaptive"].includes(body.strategy) ||
    !Number.isFinite(body.maxDistance) || body.maxDistance < 0 || body.maxDistance > 2 ||
    (body.ranking!==undefined&&!isRankingStrategy(body.ranking)) ||
    (body.focusedQuery!==undefined&&typeof body.focusedQuery!=="boolean") ||
    (body.intentRouting!==undefined&&typeof body.intentRouting!=="boolean")) return NextResponse.json({error:"Invalid retrieval settings."},{status:400});
  try {
    const current=effectiveRagSettings(await getRagRuntimeSettings());
    const ranking=body.ranking ?? current.ranking;
    if(ranking==="cross-encoder"&&!process.env.RAG_RERANK_URL) return NextResponse.json({error:"Configure a private reranker endpoint before selecting cross-encoder."},{status:400});
    await saveRagRuntimeSettings({ enabled:body.enabled, topK:boundedInteger(body.topK,current.topK,1,10), maxDistance:body.maxDistance,
      strategy:body.strategy, adaptiveMaxK:boundedInteger(body.adaptiveMaxK,current.adaptiveMaxK,1,10),
      contextTokenBudget:boundedInteger(body.contextTokenBudget,current.contextTokenBudget,1000,32000),
      ranking,candidateK:boundedInteger(body.candidateK,current.candidateK,10,100),focusedQuery:body.focusedQuery??current.focusedQuery,
      intentRouting:body.intentRouting??current.intentRouting });
    return NextResponse.json({saved:true});
  }
  catch (error) { console.error("[rag admin] Settings save failed", error); return NextResponse.json({ error:"Could not save settings. Provision the portfolio table first." }, { status:503 }); }
}

export async function POST(req: NextRequest) {
  if (!await isValidAdminRequest(req)) return unauthorized();
  if (!originAllowed(req)) return NextResponse.json({error:"Cross-origin request forbidden."},{status:403});
  const body = await req.json().catch(() => ({}));
  if (!["reindex","sync-profile","verify"].includes(body?.action)) return NextResponse.json({ error:"Unknown action." }, { status:400 });
  const index=getRagConfig().indexName;
  const corpusHash=privateHash();
  if(corpusHash && body.action==="sync-profile") return NextResponse.json({error:"Publish through the reviewed corpus release workflow while a private snapshot is active."},{status:409});
  const operationId=crypto.randomUUID();
  try { await acquireRagPublishLease(operationId); }
  catch { return NextResponse.json({error:"An index operation is already running or the index lock is unavailable."},{status:409}); }
  const signal=AbortSignal.timeout(24000);
  try {
    if(body.action==="verify"){
      const corpus=await buildCurrentPortfolioChunks();
      const verified=await verifyEvaluationIndex(corpus,signal);
      return NextResponse.json({index,corpusHash,chunks:verified.vectors,verified:true});
    }
    await saveRagStatus({ state:"running", index, corpusHash, startedAt:new Date().toISOString() });
    const content = body.action === "sync-profile" ? await syncSourceControlledProfile() : undefined;
    const corpus=await buildCurrentPortfolioChunks();
    const result = await indexPortfolioKnowledge({chunks:corpus,signal});
    await verifyEvaluationIndex(corpus,signal);
    await saveRagStatus({ state:"ready", completedAt:new Date().toISOString(), ...result, corpusHash, verified:true, ...(content ? { content } : {}) });
    return NextResponse.json({ ...result, content, verified:true });
  } catch (error) {
    const message = error instanceof Error && error.message.startsWith("Index/corpus drift")
      ? "Index verification failed. The indexed passages differ from the selected corpus."
      : "Index operation failed. Refresh status and verify the index before retrying.";
    if(body.action!=="verify"){
      try { await saveRagStatus({ state:"error", index, corpusHash, completedAt:new Date().toISOString(), message }); } catch {}
    }
    console.error("[rag admin] Index operation failed",error instanceof Error?error.name:"UnknownError");
    return NextResponse.json({ error:message }, { status:503 });
  } finally {
    await releaseRagPublishLease(operationId).catch(()=>undefined);
  }
}
