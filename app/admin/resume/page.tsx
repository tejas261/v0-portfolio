import type { Metadata } from "next";
import ResumeDashboard from "@/components/resume-dashboard";

export const metadata: Metadata = {
  title: "Resume manager | Tejas M",
  robots: { index: false, follow: false },
};

export default function ResumePage() {
  return <ResumeDashboard />;
}
