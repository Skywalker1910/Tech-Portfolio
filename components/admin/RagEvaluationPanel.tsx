"use client";
import { useState } from "react";
import type { AdminEvaluationReport } from "@/lib/rag/admin-evaluation";
import RagHelp from "./RagHelp";

type Plan={available:boolean;limitation:string;prices:Array<{model:string;inputPerMillion?:number;reservationInputPerMillion?:number;outputPerMillion?:number;verifiedAt?:string;source?:string}>};
export default function RagEvaluationPanel({disabled,onBusy}:{disabled:boolean;onBusy:(busy:boolean)=>void}) {
  const [preset,setPreset]=useState("published");const [caseId,setCaseId]=useState("dev-followup-movie");
  const [plan,setPlan]=useState<Plan|null>(null);const [approved,setApproved]=useState(false);const [busy,setBusy]=useState(false);
  const [report,setReport]=useState<AdminEvaluationReport|null>(null);const [message,setMessage]=useState("");
  async function request(action:string) {
    setBusy(true);onBusy(true);setMessage("");
    try {
      const response=await fetch("/api/admin/rag/evaluation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        action,preset,caseId,approved,budgetUsd:.05,priceRevision:JSON.stringify(plan?.prices),requestId:crypto.randomUUID()})});
      if(response.status===401){location.assign("/admin/login");return;}
      const data=await response.json();if(!response.ok)throw new Error(data.error);
      if(data.plan){setPlan(data.plan);setApproved(false);setReport(null);}if(data.report)setReport(data.report);
    }catch(error){setMessage(error instanceof Error?error.message:"Request failed. Check last-run status before retrying.");}
    finally{setBusy(false);onBusy(false);}
  }
  async function status() {
    try {const response=await fetch("/api/admin/rag/evaluation",{cache:"no-store"});const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      setReport(data.status?.report ?? null);setMessage(data.status?.state==="running"?"Last run is running or interrupted. No automatic retry; its lock lasts two minutes.":"Loaded last stored report (synthetic answer text is not stored).");
    }catch{setMessage("Could not load evaluation status.");}
  }
  const scored=report?.rows.filter(row=>row.rankingMetrics)??[];
  const intentRows=report?.intentRows??[];
  const intentScored=intentRows.filter(row=>row.metrics);
  const intentAverage=(key:"precision"|"recall"|"f1")=>intentScored.length
    ? (intentScored.reduce((sum,row)=>sum+(row.metrics?.[key]??0),0)/intentScored.length).toFixed(3):"—";
  const average=(key:"ndcg"|"recall"|"reciprocalRank")=>scored.length
    ? (scored.reduce((sum,row)=>sum+(row.rankingMetrics?.[key]??0),0)/scored.length).toFixed(3) : "Unavailable";
  return <section id="rag-evaluation" className="mt-6 scroll-mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
    <h2 className="font-semibold">Evaluate published knowledge</h2>
    <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">Run a retrieval check after publishing. Each approved run reserves up to $0.05 for OpenAI API usage.</p>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <select aria-label="Evaluation preset" disabled={busy||disabled} value={preset} onChange={e=>{setPreset(e.target.value);setPlan(null);setApproved(false);setReport(null);}} className="max-w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-sm">
        <option value="published">Post-publish retrieval check</option><option value="intents">Intent and catalog coverage</option><option value="retrieval">Compare evidence limits</option><option value="answers">Compare generated answers</option>
      </select>
      <RagHelp label="Evaluation preset">Post-publish checks your current settings against evidence in the active index. Intent and catalog coverage checks full and filtered inventories, details, comparisons, and follow-ups. Evidence comparison tests fixed and adaptive limits. Answer comparison generates responses for one question so you can review their claims.</RagHelp>
      {preset==="answers"&&<select aria-label="Synthetic question" value={caseId} disabled={busy||disabled} onChange={e=>{setCaseId(e.target.value);setPlan(null);setApproved(false);}} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-sm">
        <option value="dev-followup-movie">Follow-up: movie demo</option><option value="dev-career">Career summary</option><option value="dev-paraphrase-movies">Movie architecture paraphrase</option><option value="dev-missing-salary">Missing salary: refusal</option><option value="dev-ambiguous-it">Ambiguous: clarification</option>
      </select>}
      {preset==="answers"&&<RagHelp label="Synthetic question">Selects a fixed professional question, follow-up, or refusal example. The tests use authored questions rather than visitor conversation logs.</RagHelp>}
      <button disabled={busy||disabled} onClick={()=>void request("dry-run")} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-50">Prepare evaluation</button>
      <RagHelp label="Prepare evaluation">Shows the selected evaluation and its verified model rates before spending. The preview does not call the embedding or generation API.</RagHelp>
      <button disabled={busy||disabled} onClick={()=>void status()} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-50">Last-run status</button>
      <RagHelp label="Last-run status">Shows the last saved aggregate results and whether a run is in progress. Generated answer text is only shown during its current session.</RagHelp>
    </div>
    {plan&&<div className="mt-4 space-y-3 text-xs">
      <p>{plan.limitation}</p>
      {(preset==="retrieval"||preset==="answers")&&<p>Tests fixed 4, 6 and 8 passages plus adaptive retrieval, with a 0.65 distance cutoff and a 12,000-unit context budget. Cached retrieval timings are marked in the results.</p>}
      {plan.prices.map(price=><p key={price.model}>{price.model}: ${price.inputPerMillion ?? "unverified"} input / ${price.outputPerMillion ?? "unverified"} output per million tokens. {price.reservationInputPerMillion&&<>Reservation input ceiling: ${price.reservationInputPerMillion} (cache-write surcharge included). </>}Verified {price.verifiedAt ?? "never"}. {price.source&&<a className="text-orange-500 underline" href={price.source} target="_blank" rel="noreferrer">Official rates</a>}</p>)}
      {!plan.available&&<p className="text-orange-500">Paid execution disabled: check API configuration and refresh rate verification (expires after seven days).</p>}
      <label className="flex gap-2"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)} className="accent-orange-500"/> I approve one paid run with an OpenAI reservation cap of $0.05. A partial/failed run can still cost money.</label>
      <div className="flex items-center gap-1"><button disabled={!approved||!plan.available||busy||disabled} onClick={()=>void request("run")} className="cta-primary rounded-lg px-4 py-2 text-sm disabled:opacity-50">{busy?"Evaluating…":preset==="published"?"Evaluate published index":"Run approved test"}</button>
        <RagHelp label="Run evaluation">Runs the approved preset with a fixed budget. Checks the full index before and after searching. The report records any failure or early stop.</RagHelp></div>
    </div>}
    {message&&<p role="status" className="mt-4 text-sm text-orange-500">{message}</p>}
    {report&&<div className="mt-5 text-xs">
      <p className="font-semibold">{report.state} · {report.paidCalls} paid requests · ${report.reservedMaximumUsd.toFixed(6)} reserved upper bound · {(report.elapsedMs/1000).toFixed(1)}s</p>
      <p className="mt-2 text-[var(--muted)]">{report.corpusChunks} published chunks · pre/post index verification: {report.indexVerified?"passed":"not completed"}. {report.stopReason}</p>
      {report.publication&&report.preset!=="intents"&&<div className="mt-3 rounded-lg border border-[var(--border)] p-3">
        <p>{report.publication.index} · {report.publication.ranking} · {scored.length} scored · {report.publication.skipped} unmatched fixtures</p>
        <p className="mt-2 font-medium">Mean nDCG {average("ndcg")} · Recall {average("recall")} · MRR {average("reciprocalRank")}</p>
        <p className="mt-1 text-[var(--muted)]">nDCG rewards early relevant passages, recall measures labeled evidence found, and MRR tracks the first relevant rank.</p>
      </div>}
      {report.preset==="intents"&&<div className="mt-3 space-y-3">
        <div className="rounded-lg border border-[var(--border)] p-3">
          <p className="font-semibold">{intentRows.filter(row=>row.pass).length}/{intentRows.length} checks passed · {intentRows.filter(row=>row.intentCorrect).length}/{intentRows.length} intents correct</p>
          <p className="mt-2">Entity precision {intentAverage("precision")} · Recall {intentAverage("recall")} · F1 {intentAverage("f1")}</p>
          <p className="mt-1 text-[var(--muted)]">Entity coverage compares the selected projects and roles with the expected IDs. Catalog lists are also checked against the delivered text. These tests evaluate routing and evidence selection.</p>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr>{["Question family","Expected / actual intent","Entities","Recall / F1","Check","Latency"].map(h=><th key={h} className="border-b border-[var(--border)] p-2">{h}</th>)}</tr></thead>
          <tbody>{intentRows.map(row=><tr key={row.id}><td className="p-2">{row.family}<br/>{row.id}</td><td className="p-2">{row.expected} / {row.intent}</td><td className="p-2">{row.selectedCount} / {row.expectedCount??"—"}</td><td className="p-2">{row.metrics?row.metrics.recall.toFixed(2)+" / "+row.metrics.f1.toFixed(2):"—"}</td><td className={`p-2 ${row.pass?"text-emerald-500":"text-orange-500"}`}>{row.pass?"Pass":"Review"}{!row.valid&&" · stale labels"}</td><td className="p-2">{Math.round(row.durationMs)}ms</td></tr>)}</tbody>
        </table></div>
      </div>}
      {report.preset==="answers"&&<p className="mt-2">Review the answers for factual accuracy, grounding, completeness, relevance, and appropriate refusal.</p>}
      {report.rows.length>0&&<div className="mt-3 overflow-x-auto"><table className="w-full text-left"><thead><tr>{["Fixture / mode","Policy","Hit@3 / at K","Kept / candidates","Duplicates","Coverage","Retrieval"].map(h=><th className="border-b border-[var(--border)] p-2" key={h}>{h}</th>)}</tr></thead>
        <tbody>{report.rows.map((row,i)=><tr key={i}><td className="p-2">{row.caseId}<br/>{row.mode}</td><td className="p-2">{row.policy}</td><td className="p-2">{row.independentHitAt3===null?"N/A":String(row.independentHitAt3)} / {row.hit===null?"N/A":String(row.hit)}</td><td className="p-2">{row.sourceIds.length} / {row.qualifyingCount}</td><td className="p-2">{row.duplicatesRemoved}</td><td className="p-2">{row.termCoverage===null?"N/A":`${Math.round(row.termCoverage*100)}%`}</td><td className="p-2">{Math.round(row.retrievalMs)}ms {row.semanticRequestReused&&"(cached)"}</td></tr>)}</tbody></table></div>}
      {report.rows.filter(row=>row.answer?.text).map((row,i)=><div key={i} className="mt-4 rounded-lg border border-[var(--border)] p-3"><p className="font-semibold">{row.caseId} · {row.policy} · {row.answer!.completed?"completed":"truncated/incomplete"} · {row.answer!.inputTokens ?? "?"} input / {row.answer!.outputTokens ?? "?"} output tokens · {Math.round(row.answer!.latencyMs)}ms</p><p className="mt-2 whitespace-pre-wrap leading-relaxed">{row.answer!.text}</p></div>)}
    </div>}
  </section>;
}
