import { DeleteVectorsCommand, ListVectorsCommand, PutVectorsCommand } from "@aws-sdk/client-s3vectors";
import OpenAI from "openai";
import { createS3VectorsClient, getEmbeddingConfig, getRagConfig } from "./config";
import { buildCurrentPortfolioChunks } from "./live-knowledge";
import type { PortfolioChunk } from "./types";

const EMBEDDING_BATCH_SIZE = 32;
const VECTOR_BATCH_SIZE = 100;
const batches = <T>(items:T[], size:number) => Array.from({ length:Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

async function listKeys(client: ReturnType<typeof createS3VectorsClient>, bucket:string, index:string, signal?:AbortSignal) {
  const keys:string[] = []; let nextToken:string | undefined;
  do { const result = await client.send(new ListVectorsCommand({ vectorBucketName:bucket, indexName:index, maxResults:500, nextToken }),{abortSignal:signal}); keys.push(...(result.vectors ?? []).flatMap((v) => v.key ? [v.key] : [])); nextToken = result.nextToken; } while (nextToken);
  return keys;
}

export async function indexPortfolioKnowledge({chunks:provided,signal}:{chunks?:PortfolioChunk[];signal?:AbortSignal}={}) {
  if (!process.env.OPENAI_API_KEY) throw new Error("Set OPENAI_API_KEY before indexing.");
  const rag = getRagConfig(); const embeddingConfig = getEmbeddingConfig();
  if (!rag.vectorBucketName) throw new Error("Set RAG_VECTOR_BUCKET before indexing.");
  const chunks = provided ?? await buildCurrentPortfolioChunks();
  if (!chunks.length) throw new Error("Refusing to publish an empty corpus.");
  const openai = new OpenAI({ apiKey:process.env.OPENAI_API_KEY,baseURL:"https://api.openai.com/v1",timeout:15000,maxRetries:0 });
  const embeddings:number[][] = [];
  for (const batch of batches(chunks, EMBEDDING_BATCH_SIZE)) {
    const response = await openai.embeddings.create({ model:embeddingConfig.model, input:batch.map((c) => c.searchText), dimensions:embeddingConfig.dimensions, encoding_format:"float" },{signal});
    const ordered=response.data.sort((a,b)=>a.index-b.index);
    if (ordered.length!==batch.length || ordered.some((item,i)=>item.index!==i||item.embedding.length!==embeddingConfig.dimensions||item.embedding.some(v=>!Number.isFinite(v)))) throw new Error("Invalid embedding batch.");
    embeddings.push(...ordered.map(item=>item.embedding));
  }
  if (embeddings.length !== chunks.length) throw new Error(`Expected ${chunks.length} embeddings, received ${embeddings.length}.`);
  const client = createS3VectorsClient();
  try {
    const existing = await listKeys(client, rag.vectorBucketName, rag.indexName, signal);
    const vectors = chunks.map((chunk, i) => ({ key:chunk.id, data:{ float32:embeddings[i] }, metadata:{ documentId:chunk.documentId, title:chunk.title, section:chunk.section, href:chunk.href, content:chunk.content, embeddingModel:embeddingConfig.model } }));
    for (const batch of batches(vectors, VECTOR_BATCH_SIZE)) await client.send(new PutVectorsCommand({ vectorBucketName:rag.vectorBucketName, indexName:rag.indexName, vectors:batch }),{abortSignal:signal});
    const current = new Set(chunks.map((chunk) => chunk.id)); const stale = existing.filter((key) => !current.has(key));
    for (const batch of batches(stale, VECTOR_BATCH_SIZE)) await client.send(new DeleteVectorsCommand({ vectorBucketName:rag.vectorBucketName, indexName:rag.indexName, keys:batch }),{abortSignal:signal});
    return { chunks:chunks.length, removed:stale.length, model:embeddingConfig.model, dimensions:embeddingConfig.dimensions, bucket:rag.vectorBucketName, index:rag.indexName };
  } finally { client.destroy(); }
}

export async function countIndexedVectors() {
  const rag = getRagConfig(); if (!rag.vectorBucketName) return 0;
  const client = createS3VectorsClient();
  try { return (await listKeys(client, rag.vectorBucketName, rag.indexName)).length; } finally { client.destroy(); }
}
