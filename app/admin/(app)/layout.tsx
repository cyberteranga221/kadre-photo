import type { Metadata } from "next";
import Frame from "@/components/admin/Frame";
import { AdminProvider } from "@/components/admin/store";

export const metadata: Metadata = { title: "Espace admin", robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminProvider><Frame>{children}</Frame></AdminProvider>;
}
