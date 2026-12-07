"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Shield, Eye, EyeOff, Loader2 } from "lucide-react";


export default function AdminSignIn({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  // Redirect if the HttpOnly admin session is already valid.
  useEffect(() => {
    if (preview) return;
    fetch("/api/admin/session").then((response) => { if (response.ok) router.replace("/admin"); }).catch(() => {});
  }, [preview, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview || !key.trim() || status === "loading") return;

    setStatus("loading");
    setErrorMsg("");

    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.trim() }),
      });

      if (res.ok) {
        router.push("/admin");
      } else {
        setStatus("error");
        setErrorMsg(res.status === 429 ? "Login is locked after three failed attempts. Try again when the 24-hour lock expires." : res.status === 503 ? "Login temporarily unavailable." : "Access denied.");
      }
    } catch {
      setStatus("error");
      setErrorMsg("Connection error. Please try again.");
    }
  };

  return (
    <main className="min-h-dvh bg-[var(--bg)] px-5 text-[var(--text)]">
      <header className="mx-auto max-w-5xl border-b border-[var(--border)] py-5 text-lg font-semibold">Portfolio Admin</header>
      <section className="mx-auto max-w-md py-14 sm:py-24">
        <div className="mx-auto mb-9 grid size-24 place-items-center rounded-full bg-gradient-to-br from-orange-400 via-rose-400 to-indigo-500 p-1">
          <div className="grid size-full place-items-center rounded-full bg-[var(--bg)]"><Shield size={38} strokeWidth={1.5} aria-hidden="true" /></div>
        </div>
        <h1 className="text-center text-3xl font-semibold tracking-tight">Sign in to Command Center</h1>
        <p className="mt-3 text-center text-[var(--muted)]">{preview ? "Local design preview" : "Use your admin key on this enrolled device."}</p>
        <form className="mt-9 space-y-5" onSubmit={handleSubmit}>
          <div className="relative rounded-xl border border-[var(--border)] px-4 py-2 focus-within:ring-2 focus-within:ring-blue-500">
            <label htmlFor="admin-key" className="block text-xs text-[var(--muted)]">Admin key</label>
            <input id="admin-key" disabled={preview} type={showKey ? "text" : "password"} value={key} onChange={e => setKey(e.target.value)} autoComplete="current-password" className="w-full bg-transparent pr-10 outline-none" />
            <button disabled={preview} type="button" aria-label={showKey ? "Hide key" : "Show key"} onClick={() => setShowKey(!showKey)} className="absolute inset-y-0 right-3 px-2">{showKey ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
          </div>
          {errorMsg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorMsg}</p>}
          <button disabled={preview || !key.trim() || status === "loading"} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-medium text-white disabled:opacity-50">
            {status === "loading" && <Loader2 size={16} className="animate-spin"/>}
            {status === "loading" ? "Verifying…" : "Continue"}
          </button>
        </form>
      </section>
    </main>
  );
}
