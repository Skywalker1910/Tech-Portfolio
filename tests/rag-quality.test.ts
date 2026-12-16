import assert from "node:assert/strict";
import test from "node:test";
import { answerMetrics, pairedDifference, parseAnswerAssessment, retrievalMetrics, validateCases } from "../lib/rag/quality-metrics";
import { reciprocalRankFusion, validateRerank } from "../lib/rag/ranking";
import { focusedRetrievalQuery } from "../lib/rag/policy";
import { parsePrivateCorpus } from "../lib/rag/private-corpus";
import { retrievePortfolioContext } from "../lib/rag/retrieval";

const chunk = (id:string, content="Amdocs regression tests") => ({id, documentId:id, title:id, section:"Overview", href:"/experience", content, searchText:content});

test("graded retrieval respects rank, misses, and duplicate IDs",()=>{
  const metrics=retrievalMetrics(["unknown","less","less","best"],[{id:"best",grade:3},{id:"less",grade:1},{id:"missing",grade:1}],3);
  assert.equal(metrics.precision,2/3);
  assert.equal(metrics.recall,2/3);
  assert.equal(metrics.reciprocalRank,.5);
  assert.ok(metrics.ndcg!>0&&metrics.ndcg!<1);
  assert.equal(metrics.judgedFraction,2/3);
  assert.equal(retrievalMetrics([],[],4).ndcg,null);
});

test("paired statistics reject mismatched cases and preserve identical deltas",()=>{
  const base=[{id:"a",family:"followups",value:.25},{id:"b",family:"followups",value:.5},{id:"c",family:"direct",value:0}];
  const candidate=base.map(row=>({...row,value:row.value+.25}));
  assert.deepEqual(pairedDifference(base,candidate),{mean:.25,lower:.25,upper:.25,families:2});
  assert.throws(()=>pairedDifference(base,candidate.map(row=>({...row,id:"other"}))),/identical cases/);
});

test("question families cannot cross splits or cite missing evidence",()=>{
  const row={id:"1",family:"grading",category:"experience",split:"development" as const,behavior:"answer" as const,question:"Grading?",reference:"nbgrader",qrels:[{id:"grader",grade:3 as const}],requiredFacts:[],forbiddenClaims:[]};
  assert.throws(()=>validateCases([row,{...row,id:"2",split:"heldout"}],new Set(["grader"])),/leaks/);
  assert.throws(()=>validateCases([row],new Set()),/stale/);
});

test("answer assessment distinguishes partial evidence from good behavior",()=>{
  const review=parseAnswerAssessment(JSON.stringify({claims:[{claim:"uses nbgrader",supported:true},{claim:"no human review",supported:false}],
    requiredFacts:[{fact:"estimate",covered:false}],relevant:true,behaviorCorrect:true,forbiddenClaimPresent:true}),["estimate"]);
  assert.deepEqual(answerMetrics(review),{faithfulness:.5,completeness:0,relevance:1,behaviorAccuracy:1,forbiddenClaimRate:1});
  assert.throws(()=>parseAnswerAssessment(JSON.stringify(review),["different fact"]),/Invalid/);
});

test("fusion boosts independently retrieved evidence and reranker cannot add sources",()=>{
  const a=chunk("a"), b=chunk("b"), c=chunk("c");
  assert.equal(reciprocalRankFusion([[a,b],[c,b]])[0].id,"b");
  assert.throws(()=>validateRerank([a,b],[{id:"a",score:1},{id:"foreign",score:2}]),/Invalid/);
  assert.throws(()=>validateRerank([a,b],[{id:"a",score:1},{id:"a",score:2}]),/Invalid/);
});

test("runtime uses current citation metadata and falls back when reranking fails",async()=>{
  const approved=chunk("approved");
  const result=await retrievePortfolioContext("Amdocs regression",{ranking:"cross-encoder",corpus:[approved],settings:{enabled:true,maxDistance:.65},
    semanticSearch:async()=>[{...approved,href:"/stale",distance:.1},{...chunk("unpublished"),distance:.1}],
    reranker:async()=>{throw Error("timeout");}});
  assert.equal(result.diagnostics?.rerankerStatus,"fallback");
  assert.deepEqual(result.chunks.map(c=>[c.id,c.href]),[["approved","/experience"]]);
});

test("focused retrieval drops a previous topic on an explicit topic change",()=>{
  const history=[{role:"user",content:"Explain Amdocs automation"},{role:"assistant",content:"Unverified fact"}];
  assert.equal(focusedRetrievalQuery([...history,{role:"user",content:"Now explain RolePilot"}]),"Now explain RolePilot");
  assert.equal(focusedRetrievalQuery([...history,{role:"user",content:"How much did it save?"}]),"Explain Amdocs automation\nHow much did it save?");
});

test("private corpus rejects non-answer-safe documents, unapproved routes and credential blocks",()=>{
  const document={id:"d",title:"Example",route:"/projects",visibility:"answer-safe",sources:[{url:"https://example.com",revision:"r",reviewedAt:"2026-12-15",paths:[]}],
    sections:[{heading:"Overview",content:"Verified project detail."}]};
  assert.equal(parsePrivateCorpus({schemaVersion:1,documents:[document]}).documents.length,1);
  for(const invalid of [{...document,visibility:"internal"},{...document,route:"/admin"},{...document,sections:[{heading:"Secret",content:"-----BEGIN PRIVATE KEY-----"}]}]){
    assert.throws(()=>parsePrivateCorpus({schemaVersion:1,documents:[invalid]}),/Invalid|credential/);
  }
});
