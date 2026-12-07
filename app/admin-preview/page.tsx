import { notFound } from "next/navigation";
import AdminSignIn from "@/components/admin/AdminSignIn";

export default function AdminPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AdminSignIn preview />;
}
