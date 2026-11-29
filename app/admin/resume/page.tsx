"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Upload, ExternalLink, CheckCircle2, AlertCircle } from "lucide-react";
import { MAX_RESUME_BYTES, RESUME_URL } from "@/lib/resume-config";

type Status = { configured:boolean; source:"s3"|"bundled"; size:number|null; updatedAt:string|null; filename:string };

export default function ResumeAdminPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status,setStatus] = useState<Status|null>(null);
  const [file,setFile] = useState<File|null>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState<{ kind:"success"|"error"; text:string }|null>(null);

  const load = () => fetch("/api/admin/resume",{ cache:"no-store" }).then(async response=>{
    if(response.status===401){window.location.assign("/admin/login");return;}
    if(!response.ok) throw new Error((await response.json()).error ?? "Could not load resume status.");
    setStatus(await response.json());
  }).catch(error=>setMessage({kind:"error",text:error instanceof Error?error.message:"Could not load resume status."}));
  useEffect(()=>{void load();},[]);

  async function upload() {
    if(!file)return;
    setBusy(true);setMessage(null);
    const form=new FormData();form.set("resume",file);
    try {
      const response=await fetch("/api/admin/resume",{method:"POST",body:form});
      const body=await response.json();if(!response.ok)throw new Error(body.error ?? "Upload failed.");
      setStatus(body);setFile(null);if(inputRef.current)inputRef.current.value="";
      setMessage({kind:"success",text:"Resume updated. All public resume links now serve this PDF."});
    } catch(error) { setMessage({kind:"error",text:error instanceof Error?error.message:"Upload failed."}); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-3xl p-6 md:p-10">
    <div className="mb-8"><p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--sub-muted)]">Content</p><h1 className="text-2xl font-semibold text-[var(--text)]">Resume</h1><p className="mt-2 text-sm text-[var(--muted)]">Replace the PDF served by every Resume link without changing its public URL.</p></div>
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="flex gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-orange-500/25 bg-orange-500/10 text-orange-500"><FileText size={20}/></span><div><h2 className="text-sm font-semibold text-[var(--text)]">Current public resume</h2><p className="mt-1 text-xs text-[var(--muted)]">{status ? `${status.source === "s3" ? "Uploaded version" : "Bundled fallback"} · ${status.size ? `${Math.round(status.size/1024)} KB` : "size unavailable"}` : "Loading…"}</p>{status?.updatedAt&&<p className="mt-1 text-[10px] text-[var(--sub-muted)]">Updated {new Date(status.updatedAt).toLocaleString()}</p>}</div></div>
        <a href={RESUME_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text)] transition hover:border-orange-500/50">Open PDF <ExternalLink size={12}/></a>
      </div>
      {!status?.configured&&<div className="mb-5 flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-700 dark:text-amber-300"><AlertCircle size={15} className="mt-0.5 shrink-0"/><span>The bundled PDF is live. Configure <code>RESUME_BUCKET</code> on the deployed app to enable admin uploads.</span></div>}
      <label htmlFor="resume-upload" className="mb-2 block text-xs font-semibold text-[var(--text)]">New PDF</label>
      <input ref={inputRef} id="resume-upload" type="file" accept="application/pdf,.pdf" onChange={event=>{const next=event.target.files?.[0]??null;setFile(next);setMessage(null);}} className="block w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--muted)] file:mr-3 file:rounded-full file:border-0 file:bg-orange-500/10 file:px-3 file:py-2 file:font-semibold file:text-orange-600 dark:file:text-orange-400"/>
      <p className="mt-2 text-[10px] text-[var(--sub-muted)]">PDF only · Maximum {MAX_RESUME_BYTES/1024/1024} MB · Uploading replaces the previous stored version.</p>
      {message&&<p role="status" className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs ${message.kind==="success"?"border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300":"border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"}`}>{message.kind==="success"?<CheckCircle2 size={15}/>:<AlertCircle size={15}/>} {message.text}</p>}
      <button type="button" disabled={!file||busy||!status?.configured} onClick={upload} className="mt-5 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-45"><Upload size={15}/>{busy?"Uploading…":"Upload and replace"}</button>
    </section>
  </div>;
}
