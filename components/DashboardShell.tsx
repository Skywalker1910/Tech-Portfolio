"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ChevronRight, LogOut, ShieldCheck } from "lucide-react";
import { navigation } from "./admin/navigation";

const titles: Record<string, string> = {
  "/admin": "Overview", "/admin/projects": "Projects", "/admin/experience": "Experience",
  "/admin/resume": "Resume", "/admin/messages": "Messages", "/admin/traffic": "Traffic",
  "/admin/rag": "BB-8 & RAG", "/admin/ai-usage": "API usage", "/admin/chat-review": "Prompt review",
};

export default function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => {});
    router.push("/admin/login");
  }

  if (pathname === "/admin/login") return <>{children}</>;

  return (
    <div className="admin-shell flex min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <aside className="sticky top-0 flex h-screen w-[4.5rem] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] md:w-60">
        <Link href="/admin" className="flex h-[4.5rem] items-center justify-center gap-3 border-b border-[var(--border)] px-3 md:justify-start md:px-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white"><ShieldCheck size={19} /></span>
          <span className="hidden min-w-0 md:block"><span className="block truncate text-sm font-semibold">Command Center</span><span className="text-xs text-[var(--muted)]">Portfolio</span></span>
        </Link>
        <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto p-2 md:p-3">
          {navigation.map(({ label, href, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname === href || pathname?.startsWith(`${href}/`);
            return <Link key={href} href={href} title={label} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center justify-center gap-3 rounded-lg px-3 text-sm transition-colors md:justify-start ${active ? "bg-orange-500/10 font-medium text-orange-600 dark:text-orange-300" : "text-[var(--muted)] hover:bg-[var(--tag-bg)] hover:text-[var(--text)]"}`}><Icon size={17} strokeWidth={1.8} /><span className="hidden md:inline">{label}</span></Link>;
          })}
        </nav>
        <div className="border-t border-[var(--border)] p-2 md:p-3">
          <button onClick={signOut} title="Sign out" className="flex min-h-10 w-full items-center justify-center gap-3 rounded-lg px-3 text-sm text-[var(--muted)] hover:bg-[var(--tag-bg)] hover:text-[var(--text)] md:justify-start"><LogOut size={17} strokeWidth={1.8} /><span className="hidden md:inline">Sign out</span></button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-[4.5rem] items-center border-b border-[var(--border)] bg-[var(--bg)]/90 px-5 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 text-sm"><Link href="/admin" className="text-[var(--muted)] hover:text-[var(--text)]">Command Center</Link><ChevronRight size={14} className="text-[var(--sub-muted)]" /><h1 className="font-medium">{titles[pathname ?? ""] ?? "Admin"}</h1></div>
        </header>
        <main className="min-h-[calc(100vh-4.5rem)]">{children}</main>
      </div>
    </div>
  );
}
