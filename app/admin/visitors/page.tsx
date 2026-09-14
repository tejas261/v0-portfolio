import type { Metadata } from "next";
import VisitorDashboard from "@/components/visitor-dashboard";

export const metadata: Metadata = {
  title: "Visitor analytics | Tejas M",
  robots: { index: false, follow: false },
};

export default function VisitorsPage() {
  return <VisitorDashboard />;
}
