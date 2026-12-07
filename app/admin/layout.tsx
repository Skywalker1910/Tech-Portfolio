import type { ReactNode } from "react";
import DashboardShell from "@/components/DashboardShell";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { approvedDevice } from "@/lib/adminAuth";

export const metadata = {
  title: "Admin — Command Center",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  if (!approvedDevice(await headers())) notFound();
  return <DashboardShell>{children}</DashboardShell>;
}
