import { buildPortfolioCatalog, catalogAnswer } from "./catalog";
import { classifyPortfolioQuery, selectInventory, type QueryIntent } from "./intent";
import { buildCurrentPortfolioChunks } from "./live-knowledge";
import { budgetEvidence, focusedRetrievalQuery, retrievalQuery, uniqueEvidence } from "./policy";
import { retrievePortfolioContext, type RetrievalOptions } from "./retrieval";
import type { PortfolioChunk, RetrievalResult, RetrievedChunk } from "./types";

type Message={role:string;content:string};
type RouteOptions=RetrievalOptions & {
  intentRouting?:boolean;
  focusedQuery?:boolean;
  // Dependency injection for replaying retrieval and bounded admin evaluation.
  retrieve?:(query:string,options:RetrievalOptions)=>Promise<RetrievalResult>;
};
export type RoutedAnswer = {
  intent:QueryIntent;
  retrieval:RetrievalResult;
  documentIds:string[];
  answer?:string;
};

export async function routePortfolioQuestion(messages:Message[],options:RouteOptions={}):Promise<RoutedAnswer> {
  const started=performance.now();
  const retrieve=options.retrieve??retrievePortfolioContext;
  const legacyQuery=(options.focusedQuery?focusedRetrievalQuery:retrievalQuery)(messages);
  if(options.intentRouting===false){
    const retrieval=await retrieve(legacyQuery,options);
    return {intent:{kind:"general",query:legacyQuery},retrieval,documentIds:[...new Set(retrieval.chunks.map(c=>c.documentId))]};
  }
  const corpus:PortfolioChunk[]=options.corpus??await buildCurrentPortfolioChunks();
  const catalog=buildPortfolioCatalog(corpus);
  const intent=classifyPortfolioQuery(messages,catalog);
  if(intent.kind==="inventory"||intent.kind==="clarify"){
    const entries=intent.kind==="inventory"?selectInventory(catalog,intent):[];
    const chunks=uniqueEvidence(entries.flatMap(entry=>entry.evidence));
    return {
      intent,documentIds:entries.map(entry=>entry.id),
      answer:intent.kind==="inventory"?catalogAnswer(entries,intent.subject,Boolean(intent.filters.length||intent.groups?.length||intent.within),intent.countOnly):intent.message,
      retrieval:{mode:"catalog",chunks,durationMs:performance.now()-started},
    };
  }
  if(intent.kind==="general"){
    const retrieval=await retrieve(legacyQuery,{...options,corpus});
    return {intent,retrieval,documentIds:[...new Set(retrieval.chunks.map(c=>c.documentId))]};
  }
  if(intent.documentIds.length>4){
    return {
      intent:{kind:"clarify",message:"Which two to four projects or roles would you like me to compare?"},
      documentIds:[],answer:"Which two to four projects or roles would you like me to compare?",
      retrieval:{mode:"catalog",chunks:[],durationMs:performance.now()-started},
    };
  }
  const documentIds=intent.documentIds;
  if(intent.kind==="entity"){
    const retrieval=await retrieve(intent.query,{...options,corpus,documentIds});
    return {intent,retrieval,documentIds:[...new Set(retrieval.chunks.map(c=>c.documentId))]};
  }

  // Retrieve within each entity's evidence, then interleave passages so a
  // comparison has room for every subject even if one has many more chunks.
  const results=await Promise.all(documentIds.map(id=>{
    const title=catalog.find(entry=>entry.id===id)?.title??"";
    return retrieve(`${title}\n${intent.query}`,{...options,corpus,documentIds:[id],topK:Math.min(4,options.topK??options.settings?.topK??4),strategy:"fixed"});
  }));
  const interleaved:RetrievedChunk[]=[];
  const maximum=Math.max(0,...results.map(result=>result.chunks.length));
  for(let i=0;i<maximum;i++)for(const result of results)if(result.chunks[i])interleaved.push(result.chunks[i]);
  const unique=uniqueEvidence(interleaved);
  const budget=budgetEvidence(unique,options.contextTokenBudget??options.settings?.contextTokenBudget);
  const fallback=results.find(result=>result.fallbackReason)?.fallbackReason;
  const rerankerStatus=results.some(result=>result.diagnostics?.rerankerStatus==="fallback")?"fallback"
    :results.some(result=>result.diagnostics?.rerankerStatus==="applied")?"applied":"disabled";
  const retrieval:RetrievalResult={
    mode:results.every(result=>result.mode==="s3-vectors")?"s3-vectors":"local-keyword",
    chunks:budget.chunks,durationMs:performance.now()-started,fallbackReason:fallback,
    diagnostics:{requestedK:results.reduce((sum,result)=>sum+(result.diagnostics?.requestedK??0),0),decision:"comparison",rerankerStatus,
      qualifyingCount:interleaved.length,duplicatesRemoved:interleaved.length-unique.length,budgetDropped:unique.length-budget.chunks.length,
      contextTokenUpperBound:budget.tokenUpperBound,contextTokenBudget:budget.budget,intent:"comparison"},
  };
  return {intent,retrieval,documentIds:[...new Set(retrieval.chunks.map(c=>c.documentId))]};
}
