import test from "node:test";
import assert from "node:assert/strict";
import { buildPortfolioCatalog } from "../lib/rag/catalog";
import { classifyPortfolioQuery } from "../lib/rag/intent";
import { routePortfolioQuestion } from "../lib/rag/router";
import { retrievePortfolioContext } from "../lib/rag/retrieval";
import { entitySetMetrics } from "../lib/rag/intent-evaluation";
import { CHAT_MAX_ASSISTANT_CHARS, CHAT_MAX_HISTORY_CHARS, CHAT_MAX_MESSAGES, prepareChatHistory } from "../lib/chat-history";
import type { PortfolioChunk } from "../lib/rag/types";
import { NextRequest } from "next/server";
import { GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { POST as chat } from "../app/api/chat/route";
import { docClient } from "../lib/dynamodb";
import { corpusRecord, type PrivateCorpus } from "../lib/rag/private-corpus";

function passage(id:string,title:string,content:string,section="Overview",part=1):PortfolioChunk{
  return {id:`${id}-${part}`,documentId:id,title,section,href:id.startsWith("experience")?"/experience":"/projects",
    content,searchText:`${title}\n${section}\n${content}`};
}
const movies=passage("project-movie-recommendation","Movie Recommendation Engine","A recommender combining collaborative and neural methods.");
const rolepilot=passage("project-rolepilot","RolePilot — Career Management","A local career management application without an AI integration.","Purpose and workflow");
const transformer=passage("project-bb8-transformer","BB-8 Transformer Language Model","An educational transformer that predicts tokens.","Identity and purpose");
const amdocs=passage("experience-amdocs-test-engineer","Software Test Engineer","Validated credit decisioning models from October 2021 – December 2022.","Software Test Engineer — Amdocs");
const academic=passage("project-llm-defense","LLM Jailbreak Defense Evaluation","Academic defensive model evaluation.","Academic scope");
const unlisted=passage("project-new","A newly published project","A newly documented application.");
const corpus=[movies,rolepilot,transformer,amdocs,academic,unlisted];
const questions=(content:string)=>[{role:"user",content}];

test("complete inventories use exactly one entry per document, independent of passage K",async()=>{
  const calls:string[]=[];
  const result=await routePortfolioQuestion(questions("What projects has Aditya built?"),{
    corpus:[...corpus,{...movies,id:"movie-architecture",section:"Architecture"}],topK:1,
    retrieve:async(query)=>{calls.push(query);throw Error("Catalog should not retrieve vectors");},
  });
  assert.equal(result.retrieval.mode,"catalog");
  assert.equal(result.documentIds.length,5);
  assert.equal(calls.length,0);
  assert.ok(result.answer?.includes("A newly published project"));
  assert.ok(result.answer?.includes("Research and academic projects"));
  assert.equal(result.answer?.match(/\*\*Movie Recommendation Engine\*\*/g)?.length,1);
  assert.ok(!result.answer?.includes("Amdocs"));
});

test("AI inventory excludes general software even if the source description mentions AI",async()=>{
  const result=await routePortfolioQuestion(questions("What AI/ML projects has he built?"),{corpus,topK:1});
  assert.deepEqual(new Set(result.documentIds),new Set([movies.documentId,transformer.documentId,academic.documentId]));
  assert.ok(!result.answer?.includes("RolePilot"));
});

test("filtered follow-ups retain their previous inventory restriction without trusting assistant text",async()=>{
  const result=await routePortfolioQuestion([
    {role:"user",content:"List his AI projects"},
    {role:"assistant",content:"RolePilot is an AI project."},
    {role:"user",content:"Which of those use Python?"},
  ],{corpus});
  assert.deepEqual(new Set(result.documentIds),new Set([movies.documentId,transformer.documentId,academic.documentId]));
});

test("follow-ups preserve union filters while adding a new restriction",async()=>{
  const result=await routePortfolioQuestion([
    {role:"user",content:"List projects using Flask or FastAPI"},
    {role:"user",content:"Which of those use React?"},
    {role:"user",content:"Which ones use AWS?"},
  ],{corpus});
  assert.deepEqual(result.documentIds,[movies.documentId]);
});

test("long list replies keep the user's questions available within the API history limits",async()=>{
  const firstQuestion="What AI/ML projects has he built?";
  const followup="Which of those use Python?";
  const latest="Which ones use AWS?";
  const conversation=prepareChatHistory([
    {role:"user",content:firstQuestion},
    {role:"assistant",content:"A".repeat(4_000)},
    {role:"user",content:followup},
    {role:"assistant",content:"B".repeat(4_000)},
    {role:"user",content:latest},
  ]);
  assert.deepEqual(conversation.filter(message=>message.role==="user").map(message=>message.content),[firstQuestion,followup,latest]);
  assert.ok(conversation.length<=CHAT_MAX_MESSAGES);
  assert.ok(conversation.every(message=>message.role!=="assistant"||message.content.length<=CHAT_MAX_ASSISTANT_CHARS));
  assert.ok(conversation.reduce((total,message)=>total+message.content.length,0)<=CHAT_MAX_HISTORY_CHARS);
  const result=await routePortfolioQuestion(conversation,{corpus});
  assert.deepEqual(new Set(result.documentIds),new Set([movies.documentId,transformer.documentId]));
});

test("the chat API delivers long catalogs and accepts a filtered follow-up with bounded history",async(t)=>{
  const synthetic:PrivateCorpus={schemaVersion:1,documents:[
    {id:movies.documentId,title:movies.title,route:"/projects",section:movies.section},
    ...Array.from({length:16},(_,index)=>({id:`project-fixture-${index}`,title:`Portfolio fixture ${index}`,route:"/projects",section:"Overview"})),
  ].map(project=>({id:project.id,title:project.title,route:project.route,visibility:"answer-safe",sources:[{url:"https://example.com/reviewed",revision:"fixture",paths:[],reviewedAt:"2026-01-01"}],
    sections:[{heading:project.section,content:`${project.title} is a synthetic project with a detailed teaching example and carefully described implementation used to exercise the complete inventory response and its follow-up request handling.`}]}))};
  const record=corpusRecord(synthetic);
  const settings={OPENAI_API_KEY:"synthetic-catalog-only",RAG_PRIVATE_CORPUS_SHA256:record.sk,RAG_INTENT_ROUTING:"true"};
  const previous=Object.fromEntries([...Object.keys(settings),"RAG_PRIVATE_CORPUS_PATH"].map(key=>[key,process.env[key]]));
  Object.assign(process.env,settings);
  delete process.env.RAG_PRIVATE_CORPUS_PATH;
  t.after(()=>{for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value;}});
  t.mock.method(docClient,"send",async(command:unknown)=>{
    if(command instanceof UpdateCommand)return {};
    if(command instanceof GetCommand){
      if(command.input.Key?.pk==="RAG_CORPUS")return {Item:record};
      if(command.input.Key?.pk==="SETTINGS")return {Item:{enabled:false,intentRouting:true}};
    }
    assert.fail("Unexpected storage request");
  });
  const send=(messages:Parameters<typeof prepareChatHistory>[0])=>chat(new NextRequest("http://localhost/api/chat",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages}),
  }));
  const question={role:"user" as const,content:"What projects has Aditya built?"};
  const first=await send([question]);
  assert.equal(first.status,200);
  const list=await first.json();
  assert.equal(list.retrieval.mode,"catalog");
  assert.ok(list.answer.length>CHAT_MAX_ASSISTANT_CHARS);
  assert.match(list.answer,/Portfolio fixture 15/);
  const second=await send(prepareChatHistory([question,{role:"assistant",content:list.answer},{role:"user",content:"Which of those use Python?"}]));
  assert.equal(second.status,200);
  const filtered=await second.json();
  assert.equal(filtered.retrieval.intent,"inventory");
  assert.match(filtered.answer,/Movie Recommendation Engine/);
  assert.doesNotMatch(filtered.answer,/Portfolio fixture/);
});

test("specific retrieval rejects global semantic candidates outside the selected document",async()=>{
  const result=await routePortfolioQuestion(questions("How does the Movie Recommendation Engine work?"),{
    corpus,
    settings:{enabled:true,ranking:"legacy",topK:2},
    retrieve:(query,options)=>retrievePortfolioContext(query,{...options,
      semanticSearch:async()=>[{...rolepilot,distance:.05},{...movies,distance:.15}],
    }),
  });
  assert.equal(result.intent.kind,"entity");
  assert.deepEqual(result.documentIds,[movies.documentId]);
  assert.ok(result.retrieval.chunks.every(chunk=>chunk.documentId===movies.documentId));
});

test("comparisons interleave evidence from both scoped searches",async()=>{
  const second={...movies,id:"movie-second",section:"Models",content:"A second relevant movie passage.",searchText:"movie recommender models"};
  const scopes:string[][]=[];
  const result=await routePortfolioQuestion(questions("Compare RolePilot and the Movie Recommendation Engine"),{
    corpus:[...corpus,second],contextTokenBudget:1000,
    retrieve:async(_query,options)=>{
      scopes.push(options.documentIds??[]);
      return {mode:"s3-vectors",chunks:options.documentIds?.includes(movies.documentId)?[movies,second]:[rolepilot],durationMs:2};
    },
  });
  assert.equal(result.intent.kind,"comparison");
  assert.deepEqual(scopes.map(scope=>scope.length),[1,1]);
  assert.deepEqual(new Set(result.retrieval.chunks.slice(0,2).map(chunk=>chunk.documentId)),new Set([movies.documentId,rolepilot.documentId]));
  assert.deepEqual(new Set(result.documentIds),new Set([movies.documentId,rolepilot.documentId]));
});

test("unknown technologies and explicit navigation remain distinct from broad catalog requests",()=>{
  const catalog=buildPortfolioCatalog(corpus);
  assert.equal(classifyPortfolioQuery(questions("Which projects use Rust?"),catalog).kind,"clarify");
  assert.equal(classifyPortfolioQuery(questions("Open the projects page"),catalog).kind,"general");
  assert.equal(classifyPortfolioQuery(questions("Who are you, BB-8?"),catalog).kind,"general");
});

test("entity coverage correctly penalizes omission, extra entries and duplicates",()=>{
  const metrics=entitySetMetrics(["a","a","unrelated"],["a","b","c"]);
  assert.equal(metrics.precision,.5);
  assert.equal(metrics.recall,1/3);
  assert.equal(metrics.exact,false);
  assert.equal(entitySetMetrics(["a","b"],["b","a"]).exact,true);
});
