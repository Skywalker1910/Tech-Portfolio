import assert from "node:assert/strict";
import test from "node:test";
import OpenAI from "openai";
import { NextRequest } from "next/server";
import { runAdminEvaluation, storedEvaluationReport } from "../lib/rag/admin-evaluation";
import { evaluationClaimCommand } from "../lib/rag/evaluation-store";
import { POST, GET } from "../app/api/admin/rag/evaluation/route";
import { docClient } from "../lib/dynamodb";
import * as sessions from "../app/api/admin/session/route";
import { GetCommand, PutCommand, DeleteCommand, TransactGetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { buildPortfolioChunks } from "../lib/rag/knowledge";
import { EVALUATION_PRICING } from "../lib/rag/evaluation-pricing";
import { effectiveRagSettings } from "../lib/rag/config";

const corpus=buildPortfolioChunks();
const fixtureClient = new OpenAI({apiKey:"synthetic-test-key",maxRetries:0});

test("login throttles approved devices, binds sessions, and revokes on logout",async(t)=>{
  const device="a".repeat(64), other="c".repeat(64), gateway="d".repeat(64);
  const config={ADMIN_GATEWAY_SECRET:gateway,ADMIN_DEVICE_FINGERPRINTS:[device,other].join(","),ADMIN_KEY:"test-password"};
  const originals=Object.fromEntries(Object.keys(config).map(key=>[key,process.env[key]]));
  Object.assign(process.env,config);
  t.after(()=>{for(const [key,value] of Object.entries(originals)){if(value===undefined)delete process.env[key];else process.env[key]=value;}});
  const limits = new Map<string, Record<string, unknown>>();
  let stored:Record<string,unknown>|undefined;
  t.mock.method(docClient,"send",async(command:unknown)=>{
    if (command instanceof TransactGetCommand) {
      return { Responses: command.input.TransactItems!.map(item => ({ Item: limits.get(item.Get!.Key!.sk) })) };
    } else if (command instanceof TransactWriteCommand) {
      for (const operation of command.input.TransactItems!) {
        const record = operation.Put!.Item!;
        limits.set(record.sk, record);
      }
    } else if(command instanceof PutCommand) stored=command.input.Item;
    else if(command instanceof GetCommand)return {Item:stored};
    else if(command instanceof DeleteCommand)stored=undefined;
    else assert.fail("Unexpected storage call");
    return {};
  });
  const request=(key:string,id=device,cookie="",ip="192.0.2.1")=>new NextRequest("https://admin.example/admin",{
    method:"POST",headers:{"x-admin-device":id,"x-admin-client-ip":ip,"x-admin-gateway":gateway,cookie},body:JSON.stringify({key})
  });
  assert.equal((await sessions.POST(request(config.ADMIN_KEY,"unapproved"))).status,403);
  assert.equal(limits.size,0);
  const success=await sessions.POST(request(config.ADMIN_KEY));
  assert.equal(success.status,200);
  const cookie=success.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await sessions.GET(request("",other,cookie))).status,401);
  assert.equal((await sessions.GET(request("",device,cookie))).status,200);
  await sessions.DELETE(request("",device,cookie));
  assert.equal((await sessions.GET(request("",device,cookie))).status,401);
  for(let i=1;i<3;i++)assert.equal((await sessions.POST(request("é".repeat(13)))).status,401);
  const lock = await sessions.POST(request("wrong"));
  assert.equal(lock.status,429);
  assert.equal(lock.headers.get("retry-after"),"86400");
  assert.equal((await sessions.POST(request(config.ADMIN_KEY,other))).status,429);
  assert.equal((await sessions.POST(request(config.ADMIN_KEY,device,"","192.0.2.2"))).status,429);
});

test("admin endpoints require device and session, reject unapproved/cross-origin paid runs",async(t)=>{
  const device="a".repeat(64);
  const gateway="b".repeat(64);
  t.mock.method(docClient,"send",async()=>({Item:{device,expiresAt:Date.now()/1000+60}}));
  const oldGateway=process.env.ADMIN_GATEWAY_SECRET,oldDevices=process.env.ADMIN_DEVICE_FINGERPRINTS;
  process.env.ADMIN_GATEWAY_SECRET=gateway;
  process.env.ADMIN_DEVICE_FINGERPRINTS=device;
  const prior=process.env.ADMIN_KEY; process.env.ADMIN_KEY="synthetic-admin-key";
  try {
    assert.equal((await GET(new NextRequest("http://localhost/api/admin/rag/evaluation"))).status,401);
    const headers={"x-admin-device":device,"x-admin-gateway":gateway,cookie:"portfolio_admin_session="+"c".repeat(64)};
    for(const incomplete of [{"x-admin-key":"synthetic-admin-key"},{cookie:headers.cookie},{"x-admin-device":device,cookie:headers.cookie}]) {
      assert.equal((await GET(new NextRequest("http://localhost/api/admin/rag/evaluation",{headers:new Headers(Object.entries(incomplete) as [string,string][])}))).status,401);
    }
    const send=(body:unknown,origin?:string)=>POST(new NextRequest("http://localhost/api/admin/rag/evaluation",{method:"POST",headers:{...headers,"Content-Type":"application/json",...(origin?{origin}: {})},body:JSON.stringify(body)}));
    assert.equal((await send({action:"run",preset:"retrieval",approved:false})).status,400);
    assert.equal((await send({action:"dry-run",preset:"retrieval"},"https://attacker.invalid")).status,403);
    assert.equal((await send({action:"dry-run",preset:"unknown"})).status,400);
    const dry=await send({action:"dry-run",preset:"answers"}); assert.equal(dry.status,200);
    const {plan}=await dry.json();assert.equal(plan.budgetUsd,.05);assert.equal(plan.dryRun,true);
    assert.deepEqual(plan.topK,[4,6,8]);assert.equal(plan.independentHitK,3);
  } finally {
    for(const [name,value] of Object.entries({ADMIN_KEY:prior,ADMIN_GATEWAY_SECRET:oldGateway,ADMIN_DEVICE_FINGERPRINTS:oldDevices})) {
      if(value===undefined) delete process.env[name]; else process.env[name]=value;
    }
  }
});

test("distributed claim atomically guards global lease, cooldown and request replay",()=>{
  const command=evaluationClaimCommand("fixture",1000000);
  const operations=command.input.TransactItems!;
  assert.equal(operations.length,2);
  assert.equal(operations[0].Put?.ConditionExpression,"attribute_not_exists(pk)");
  assert.match(operations[1].Update!.ConditionExpression!,/leaseUntil < :now/);
  assert.match(operations[1].Update!.ConditionExpression!,/nextAllowedAt < :now/);
  assert.equal(operations[1].Update!.ExpressionAttributeValues![":lease"],1120000);
});

test("live retrieval comparison verifies frozen index twice and labels cached reuse",async()=>{
  let verified=0;let searches=0;
  const report=await runAdminEvaluation("retrieval","dev-followup-movie",{client:fixtureClient,pricingNow:Date.parse("2026-09-30"),
    corpus:async()=>corpus,verify:async()=>{verified++;},search:async(_q,k)=>{searches++;return corpus.slice(0,k).map(c=>({...c,distance:.2}));}});
  assert.equal(report.state,"complete");assert.equal(report.indexVerified,true);assert.equal(verified,2);
  assert.equal(searches,12);assert.equal(report.paidCalls,12);assert.equal(report.rows.length,36);
  assert.equal(report.rows.filter(r=>r.mode==="runtime-hybrid").every(r=>r.semanticRequestReused),true);
  assert.equal(report.rows.filter(r=>r.policy==="4").every(r=>r.requestedK===4),true);
  assert.ok(report.reservedMaximumUsd<=.05);
});

test("index drift prevents any paid request",async()=>{
  let searches=0;
  const report=await runAdminEvaluation("retrieval","dev-career",{client:fixtureClient,pricingNow:Date.parse("2026-09-30"),corpus:async()=>corpus,
    verify:async()=>{throw new Error("Index/corpus drift: synthetic");},search:async()=>{searches++;return [];}});
  assert.equal(report.state,"incomplete");assert.equal(report.paidCalls,0);assert.equal(searches,0);
  assert.match(report.stopReason!,/index differ/);
});

test("post-publish check verifies twice and scores current runtime settings against gold passages",async()=>{
  const rolepilot={...corpus[0],id:"rolepilot-scope",documentId:"project-rolepilot",title:"RolePilot",section:"Privacy and scope",
    content:"RolePilot does not submit applications or call an AI model.",searchText:"RolePilot does not submit applications or call an AI model."};
  let verified=0;
  let queries=0;
  const report=await runAdminEvaluation("published","dev-career",{
    client:fixtureClient,pricingNow:Date.parse(EVALUATION_PRICING["text-embedding-3-small"].verifiedAt),
    corpus:async()=>[rolepilot],
    verify:async()=>{verified++;},
    runtime:async()=>({...effectiveRagSettings(),enabled:true,ranking:"rrf",topK:2,candidateK:12}),
    search:async(_query,k)=>{queries++;assert.equal(k,12);return [{...rolepilot,distance:.1}];},
  });
  assert.equal(report.state,"complete");
  assert.equal(verified,2);
  assert.equal(queries,1);
  assert.equal(report.publication?.skipped,4);
  assert.equal(report.rows[0].rankingMetrics?.ndcg,1);
  assert.equal(report.rows[0].rankingMetrics?.precision,.5);
  assert.equal(report.rows[0].answer,undefined);
});

test("intent evaluation checks the published corpus twice and pays only for scoped detail searches",async()=>{
  const project=(documentId:string,title:string,section:string)=>({...corpus[0],id:documentId+"-fixture",documentId,title,section,href:"/projects",content:`A project named ${title}.`,searchText:title});
  const fixtures=[project("project-movie-recommendation","Movie Recommendation Engine","Data and models"),
    project("project-rolepilot","RolePilot","Privacy and scope"),project("project-bb8-rag","BB-8 Co-Pilot","Overview"),
    project("project-bb8-transformer","BB-8 Transformer","Identity and purpose")];
  const scopes:string[][]=[];
  let verified=0;
  const report=await runAdminEvaluation("intents","dev-career",{
    client:fixtureClient,pricingNow:Date.parse(EVALUATION_PRICING["text-embedding-3-small"].verifiedAt),
    corpus:async()=>fixtures,verify:async()=>{verified++;},
    runtime:async()=>({...effectiveRagSettings(),intentRouting:true,enabled:true,ranking:"legacy",topK:4}),
    search:async(_query,_k,_distance,_signal,ids)=>{
      assert.ok(ids?.length===1);
      scopes.push(ids);
      return fixtures.filter(chunk=>ids.includes(chunk.documentId)).map(chunk=>({...chunk,distance:.1}));
    },
  });
  assert.equal(report.state,"complete");
  assert.equal(verified,2);
  assert.equal(report.intentRows?.length,8);
  assert.equal(report.paidCalls,4);
  assert.equal(scopes.length,4);
  assert.ok(report.intentRows?.find(row=>row.id==="all-projects")?.pass);
  assert.ok(report.intentRows?.find(row=>row.id==="compare-bb8")?.pass);
  assert.equal(report.intentRows?.find(row=>row.id==="ai-projects")?.pass,false);
});

test("answer evaluation bounds spending and stores no answer text or provider errors",async()=>{
  let calls=0;
  const client={responses:{create:async()=>{calls++;return {output_text:"synthetic private answer",status:"completed",usage:{input_tokens:100,output_tokens:20}};}}} as unknown as OpenAI;
  const report=await runAdminEvaluation("answers","dev-followup-movie",{client,pricingNow:Date.parse("2026-09-30"),corpus:async()=>corpus,
    verify:async()=>{},search:async(_q,k)=>corpus.slice(0,k).map(c=>({...c,distance:.2}))});
  assert.ok(calls>=1);assert.ok(report.reservedMaximumUsd<=.05);assert.ok(report.rows.some(r=>r.answer));
  const stored=JSON.stringify(storedEvaluationReport(report));
  assert.ok(!stored.includes("synthetic private answer"));assert.ok(!stored.includes("instructions"));
  assert.ok(!stored.includes("synthetic-test-key"));
});

test("registered generation reservation covers the published cache-write surcharge",()=>{
  assert.equal(EVALUATION_PRICING["gpt-5.6-terra"].reservationInputPerMillion,2.5);
});
