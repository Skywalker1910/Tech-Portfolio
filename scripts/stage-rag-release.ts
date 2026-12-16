import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { GetIndexCommand, CreateIndexCommand, NotFoundException } from "@aws-sdk/client-s3vectors";
import { docClient, PORTFOLIO_TABLE } from "../lib/dynamodb";
import { corpusRecord, loadPrivateCorpus } from "../lib/rag/private-corpus";
import { getEmbeddingConfig, getRagConfig, createS3VectorsClient } from "../lib/rag/config";
import { buildChunksFromDocuments } from "../lib/rag/knowledge";
import { indexPortfolioKnowledge } from "../lib/rag/indexing";
import { verifyEvaluationIndex } from "../lib/rag/evaluation-live";

async function main() {
  const corpus = await loadPrivateCorpus("private/rag/corpus.json");
  const record = corpusRecord(corpus);
  const index = `portfolio-knowledge-${record.sk.slice(0,12)}`;
  const chunks = buildChunksFromDocuments(corpus.documents);
  const embedding = getEmbeddingConfig();
  const bucket = getRagConfig().vectorBucketName;
  if (!bucket || !chunks.length || new Set(chunks.map(c=>c.id)).size!==chunks.length) throw new Error("Invalid release configuration");
  const release = { index, bucket, hash:record.sk, chunks:chunks.length, embedding };
  if (!process.argv.includes("--apply")) {
    console.log(JSON.stringify({...release,applied:false}));
    return;
  }
  if (!process.env.OPENAI_API_KEY) throw new Error("Missing embedding API credential");
  const key = {pk:record.pk,sk:record.sk};
  try {
    await docClient.send(new PutCommand({TableName:PORTFOLIO_TABLE,Item:record,ConditionExpression:"attribute_not_exists(pk)"}));
  } catch(error) {
    if (!(error instanceof Error) || error.name!=="ConditionalCheckFailedException") throw error;
    const existing = await docClient.send(new GetCommand({TableName:PORTFOLIO_TABLE,Key:key,ConsistentRead:true}));
    if (existing.Item?.payload!==record.payload) throw new Error("Existing snapshot hash resolves to different content");
  }
  const vectors=createS3VectorsClient();
  const target={vectorBucketName:bucket,indexName:index};
  try {
    const existing = await vectors.send(new GetIndexCommand(target)).catch(error=>{
      if(error instanceof NotFoundException)return null;
      throw error;
    });
    if (!existing) {
      await vectors.send(new CreateIndexCommand({...target,dimension:embedding.dimensions,dataType:"float32",distanceMetric:"cosine",
        metadataConfiguration:{nonFilterableMetadataKeys:["content"]}}));
    } else if (existing.index?.dimension!==embedding.dimensions || existing.index?.distanceMetric!=="cosine") {
      throw new Error("Release index has incompatible embedding settings");
    }
  } finally {
    vectors.destroy();
  }
  process.env.RAG_VECTOR_INDEX=index;
  process.env.RAG_PRIVATE_CORPUS_SHA256=record.sk;
  await indexPortfolioKnowledge({chunks});
  const verification = await verifyEvaluationIndex(chunks);
  console.log(JSON.stringify({...release,applied:true,verification}));
}

main().catch((error:unknown)=>{
  console.error("RAG staging failed", {
    name:error instanceof Error?error.name:"UnknownError",
    status:typeof error==="object" && error && "status" in error ? error.status:undefined,
  });
  process.exitCode=1;
});
