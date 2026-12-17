"use client";

import { useEffect, useState } from "react";
import { BrainCircuit, Database, Loader2, RefreshCw, Save, ScanSearch, UploadCloud } from "lucide-react";
import RagHelp from "@/components/admin/RagHelp";
import RagEvaluationPanel from "@/components/admin/RagEvaluationPanel";
import type { effectiveRagSettings } from "@/lib/rag/config";

type Settings = ReturnType<typeof effectiveRagSettings>;
type RagData = {
  settings:Settings;
  infrastructure:{
    connection:string;index:string;embeddingModel:string;dimensions:number;vectors:number|null;
    corpusHash:string|null;rerankerConfigured:boolean;
  };
  lastSync?:{state:string;completedAt?:string;verified?:boolean;message?:string}|null;
};

const inputClass="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 text-sm";
const panelClass="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 md:p-6";
const buttonClass="flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-medium hover:border-orange-500/40 disabled:opacity-50";

function Setting({id,label,help,children}:{id:string;label:string;help:string;children:React.ReactNode}) {
  return <div>
    <div className="flex items-center gap-1">
      <label className="text-sm font-medium" htmlFor={id}>{label}</label>
      <RagHelp label={label}>{help}</RagHelp>
    </div>
    {children}
  </div>;
}

async function ragRequest(method:"GET"|"PATCH"|"POST", body?:unknown) {
  const response=await fetch("/api/admin/rag",{method,cache:"no-store",...(method!=="GET"?{
    headers:{"Content-Type":"application/json"},body:JSON.stringify(body),
  }:{})});
  if(response.status===401){
    location.assign("/admin/login");
    throw new Error("Admin session expired.");
  }
  const data=await response.json();
  if(!response.ok) throw new Error(data.error || "RAG request failed.");
  return data;
}

export default function RagControlPage(){
  const [data,setData]=useState<RagData|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState("");
  const [message,setMessage]=useState("");
  const [evaluationBusy,setEvaluationBusy]=useState(false);
  const [verified,setVerified]=useState(false);

  useEffect(()=>{
    let active=true;
    ragRequest("GET").then(value=>{if(active)setData(value);})
      .catch(error=>{if(active)setMessage(error.message);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);

  function update<K extends keyof Settings>(key:K,value:Settings[K]){
    setData(previous=>previous?{...previous,settings:{...previous.settings,[key]:value}}:null);
  }
  async function execute(action:"save"|"verify"|"reindex"|"sync-profile"){
    if(!data || busy || evaluationBusy)return;
    if(action==="reindex"&&!confirm("Republish the selected corpus to the active vector index? This calls the embedding API."))return;
    if(action==="sync-profile"&&!confirm("Update the source-controlled project and experience records, then republish their vectors?"))return;
    setBusy(action);
    setMessage("");
    try{
      const result=action==="save"?await ragRequest("PATCH",data.settings):await ragRequest("POST",{action});
      setMessage(action==="save"?"Retrieval settings saved.":action==="verify"
        ? `Verified all ${result.chunks} indexed passages against the selected corpus.`
        : `Published and verified ${result.chunks} passages. Removed ${result.removed} stale vectors.`);
      if(action!=="save")setVerified(Boolean(result.verified));
      const refreshed:RagData=await ragRequest("GET");
      setData(previous=>action==="verify"&&previous?{...refreshed,settings:previous.settings}:refreshed);
    }catch(error){
      if(action!=="save")setVerified(false);
      setMessage(error instanceof Error?error.message:"RAG request failed.");
    }finally{setBusy("");}
  }
  const blocked=Boolean(busy)||evaluationBusy;
  if(loading)return <p className="flex items-center gap-2 p-8 text-sm text-[var(--muted)]"><Loader2 size={16} className="animate-spin"/> Inspecting RAG infrastructure…</p>;
  const settings=data?.settings;
  const infra=data?.infrastructure;

  return <div className="mx-auto max-w-6xl p-5 md:p-10">
    <div className="mb-7">
      <p className="text-[10px] font-bold uppercase tracking-[.22em] text-orange-500">BB-8 intelligence</p>
      <h1 className="mt-2 text-3xl font-semibold">RAG Control</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Tune retrieval, publish vectors, and evaluate the active index.</p>
    </div>
    {message&&<p role="status" className="mb-5 rounded-xl border border-orange-500/25 bg-orange-500/10 px-4 py-3 text-sm">{message}</p>}
    {settings&&infra&&<div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
      <section className={panelClass}>
        <h2 className="flex items-center gap-2 font-semibold"><BrainCircuit size={17} className="text-orange-500"/> Retrieval settings</h2>
        <p className="mt-2 text-xs text-[var(--muted)]">Saved settings apply to the next request.</p>
        <fieldset disabled={blocked} className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Setting id="rag-ranking" label="Ranking method" help="Legacy hybrid keeps the established keyword-first order. BM25 uses term matching only. Reciprocal rank fusion combines term and vector rankings. Diversity adds a penalty for repeated passages. Cross-encoder uses a private model to score the shortlist and falls back to rank fusion on failure.">
            <select id="rag-ranking" value={settings.ranking} onChange={e=>update("ranking",e.target.value as Settings["ranking"])} className={inputClass}>
              <option value="legacy">Legacy hybrid</option><option value="bm25">BM25 keyword ranking</option>
              <option value="rrf">Reciprocal rank fusion</option><option value="rrf-mmr">Rank fusion with diversity</option>
              <option value="cross-encoder" disabled={!infra.rerankerConfigured}>Cross-encoder{infra.rerankerConfigured?"":" (endpoint required)"}</option>
            </select>
          </Setting>
          <Setting id="rag-policy" label="Evidence count policy" help="Fixed uses the configured maximum for every question. Adaptive recognizes narrow facts, summaries, and comparisons and adjusts the maximum. Both modes retain only qualifying evidence that fits the context budget.">
            <select id="rag-policy" value={settings.strategy} onChange={e=>update("strategy",e.target.value as Settings["strategy"])} className={inputClass}>
              <option value="fixed">Fixed</option><option value="adaptive">Adaptive</option>
            </select>
          </Setting>
          <Setting id="rag-topk" label={`Standard maximum passages · ${settings.topK}`} help="The maximum number of passages the model receives on fixed requests and standard adaptive questions. A larger maximum can cover more details and also adds input tokens and potentially irrelevant evidence.">
            <input id="rag-topk" type="range" min={1} max={10} value={settings.topK} onChange={e=>update("topK",Number(e.target.value))} className="w-full accent-orange-500"/>
          </Setting>
          <Setting id="rag-adaptive" label={`Adaptive ceiling · ${settings.adaptiveMaxK}`} help="Bounds the number of retained passages in adaptive mode. Narrow facts request up to three, summaries up to six, and comparisons up to eight, subject to this ceiling.">
            <input id="rag-adaptive" type="range" min={1} max={10} value={settings.adaptiveMaxK} disabled={settings.strategy!=="adaptive"} onChange={e=>update("adaptiveMaxK",Number(e.target.value))} className="w-full accent-orange-500 disabled:opacity-40"/>
          </Setting>
          <Setting id="rag-distance" label={`Maximum vector distance · ${settings.maxDistance.toFixed(2)}`} help="Cosine distance measures how far a query vector is from a passage. Lower cutoffs are stricter and may miss paraphrases. Higher cutoffs admit more candidates and more noise. This value is a distance threshold.">
            <input id="rag-distance" type="range" min={0} max={2} step={.01} disabled={!settings.enabled||settings.ranking==="bm25"} value={settings.maxDistance} onChange={e=>update("maxDistance",Number(e.target.value))} className="w-full accent-orange-500 disabled:opacity-40"/>
          </Setting>
          <Setting id="rag-candidates" label={`Candidate shortlist · ${settings.candidateK}`} help="The number of candidates considered before choosing the final passages. A larger shortlist can improve coverage and increase reranker work. Legacy hybrid uses its own small shortlist.">
            <input id="rag-candidates" type="range" min={10} max={100} value={settings.candidateK} disabled={settings.ranking==="legacy"} onChange={e=>update("candidateK",Number(e.target.value))} className="w-full accent-orange-500 disabled:opacity-40"/>
          </Setting>
          <Setting id="rag-context" label="Source context budget" help="Caps the selected source text and labels using a conservative UTF-8 byte upper bound for tokens. Whole passages that exceed the remaining budget are skipped. Conversation and output tokens are tracked separately.">
            <input id="rag-context" type="number" min={1000} max={32000} step={1000} value={settings.contextTokenBudget} onChange={e=>update("contextTokenBudget",Number(e.target.value))} className={inputClass}/>
          </Setting>
          <div className="space-y-1">
            <Setting id="rag-semantic" label="Semantic search" help="Queries Amazon S3 Vectors with an embedding of the question. Turning it off uses local keyword ranking over the selected corpus. BM25 always searches keywords only.">
              <input id="rag-semantic" type="checkbox" checked={settings.enabled} onChange={e=>update("enabled",e.target.checked)} className="ml-1 h-4 w-4 accent-orange-500"/>
            </Setting>
            <Setting id="rag-focused" label="Focused follow-up queries" help="Uses the latest question on an explicit topic change and includes the previous user question for likely follow-ups. Turning it off combines the last two user questions on every turn.">
              <input id="rag-focused" type="checkbox" checked={settings.focusedQuery} onChange={e=>update("focusedQuery",e.target.checked)} className="ml-1 h-4 w-4 accent-orange-500"/>
            </Setting>
            <Setting id="rag-intent" label="Intent-aware retrieval" help="Answers inventory questions directly from the approved catalog. Technology filters select matching entries, specific questions search the named project or role, and comparisons retrieve evidence for each subject. Turning this off uses the standard ranked-passage pipeline for all questions.">
              <input id="rag-intent" type="checkbox" checked={settings.intentRouting} onChange={e=>update("intentRouting",e.target.checked)} className="ml-1 h-4 w-4 accent-orange-500"/>
            </Setting>
          </div>
        </fieldset>
        <div className="mt-5 flex items-center gap-1"><button disabled={blocked} onClick={()=>void execute("save")} className={`cta-primary ${buttonClass}`}><Save size={15}/> {busy==="save"?"Saving…":"Save settings"}</button><RagHelp label="Save settings">Stores the selected runtime settings in DynamoDB. Search requests use them immediately. The index and embedding model stay as deployed.</RagHelp></div>
      </section>
      <section className={panelClass}>
        <h2 className="flex items-center gap-2 font-semibold"><Database size={17} className="text-orange-500"/> Corpus and index</h2>
        <dl className="mt-4 space-y-2 text-sm">
          {[
            ["Connection",infra.connection,"Confirms whether the server can list vectors in the configured index."],
            ["Index",infra.index,"The deployment-selected Amazon S3 Vectors target used for search and publication."],
            ["Indexed passages",String(infra.vectors??"Unavailable"),"Number of stored vector records. Use Verify index to compare each record against the current corpus."],
            ["Corpus revision",infra.corpusHash?.slice(0,12)??"Published portfolio content","A private corpus revision is pinned by its SHA-256 digest. BB-8 uses that approved snapshot for evidence and keyword fallback."],
            ["Embedding model",infra.embeddingModel,"The model used to create vectors for both corpus passages and visitor queries. A model change needs a new embedding pass."],
            ["Dimensions",String(infra.dimensions),"The number of values in each embedding. The model output and index dimension must agree."],
            ["Last publication",data.lastSync?.state??"Unrecorded","The most recent publication recorded for this index. Verified means the stored passages matched the selected corpus after the write."],
          ].map(([label,value,help])=><div key={label} className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-2"><dt className="flex items-center gap-1 text-[var(--muted)]">{label}<RagHelp label={label}>{help}</RagHelp></dt><dd className="min-w-0 break-words text-right font-medium">{value}</dd></div>)}
        </dl>
        {data.lastSync?.completedAt&&<p className="mt-2 text-xs text-[var(--muted)]">{new Date(data.lastSync.completedAt).toLocaleString()} {data.lastSync.verified&&"· Verified"}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button disabled={blocked||infra.connection!=="connected"} onClick={()=>void execute("verify")} className={buttonClass}><ScanSearch size={15}/> {busy==="verify"?"Verifying…":"Verify index"}</button>
          <RagHelp label="Verify index">Reads the entire active index and compares passage IDs, metadata and embedding model with the corpus. This uses AWS reads and makes no OpenAI calls.</RagHelp>
          <button disabled={blocked||infra.connection!=="connected"} onClick={()=>void execute("reindex")} className={buttonClass}><RefreshCw size={15}/> {busy==="reindex"?"Publishing…":"Republish index"}</button>
          <RagHelp label="Republish index">Embeds the selected corpus, writes its vectors, removes obsolete entries in this index, and verifies the finished index. This calls the embedding API.</RagHelp>
          {!infra.corpusHash&&<><button disabled={blocked||infra.connection!=="connected"} onClick={()=>void execute("sync-profile")} className={buttonClass}><UploadCloud size={15}/> {busy==="sync-profile"?"Publishing…":"Publish source profile"}</button><RagHelp label="Publish source profile">Synchronizes source-controlled project and experience records with the public portfolio, then embeds and verifies the resulting knowledge.</RagHelp></>}
        </div>
        {verified&&<a href="#rag-evaluation" className="mt-4 inline-block text-sm font-medium text-orange-500 underline underline-offset-4">Evaluate the published index</a>}
      </section>
    </div>}
    <RagEvaluationPanel disabled={Boolean(busy)||!data} onBusy={setEvaluationBusy}/>
  </div>;
}
