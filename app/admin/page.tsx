"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { navigation } from "@/components/admin/navigation";

export default function AdminHome() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch("/api/admin/session").then((response) => response.ok ? setReady(true) : router.replace("/admin/login")).catch(() => router.replace("/admin/login"));
  }, [router]);

  if (!ready) return null;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 md:px-10">
      <h2 className="mb-8 text-3xl font-semibold tracking-tight">Portfolio workspace</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {navigation.slice(1).map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:bg-[var(--tag-bg)]">
            <Icon size={20} aria-hidden="true" />
            <span className="flex-1 font-medium">{label}</span>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </div>
  );
}
