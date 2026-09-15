import type { Metadata } from "next";
import Link from "next/link";
import { storesRawIp, visitorTrackingEnabled } from "@/lib/visitors/config";

export const metadata: Metadata = { title: "Privacy notice | Tejas M" };

export default function PrivacyPage() {
  const rawIp = visitorTrackingEnabled() && storesRawIp();
  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-6 px-6 py-16 text-sm leading-7">
      <Link href="/" className="text-muted-foreground">← Portfolio</Link>
      <h1 className="text-3xl font-semibold">Privacy & optional analytics</h1>
      <p>This portfolio is operated by Tejas M. Analytics is enabled by default to help me understand visits and improve the site. You can turn it off in “Privacy settings” without affecting the portfolio or chat.</p>
      <h2 className="text-xl font-medium">What is collected</h2>
      <p>
        Vercel Web Analytics starts automatically unless you have opted out or enabled a browser privacy signal. When the custom visitor log is configured,
        it records visit time, the portfolio page, referring website hostname, approximate IP-based city/region/country
        and timezone, browser family, operating-system family, device category, language, and the collection policy version.
        A secret-keyed IP hash rotates each UTC day to estimate distinct visitors. It does not identify a named person.
      </p>
      <p>{rawIp
        ? "Full IP storage is currently enabled. Your full public IP address is included in the private custom visitor log unless analytics is disabled."
        : "Full IP storage is currently disabled. The custom visitor log uses the IP transiently to create the daily hash, without retaining the original address."}</p>
      <p>The custom log does not collect precise GPS coordinates, names, email addresses, chat messages, full referrer URLs, URL query strings, or browsing activity on other sites. IP-based locations may be inaccurate, especially for VPNs and shared networks.</p>
      <h2 className="text-xl font-medium">Storage & access</h2>
      <p>Custom visitor records are stored in PostgreSQL, hosted by Prisma Postgres, and are accessible to the site operator through a protected dashboard. The dashboard shows a 30-day UTC reporting window. Older records are deleted by daily scheduled cleanup and during new-visit processing; service interruptions can delay physical deletion. Records may also be deleted sooner. Downloaded analytics exports and provider backups are separate copies managed by the operator and provider. Only the first 1,000 accepted visits per UTC day are retained.</p>
      <p>Vercel hosts the website and processes requests to deliver it. Vercel Web Analytics and hosting/security logs are separate from the custom visitor log and follow the provider’s retention policies. Declining optional analytics does not prevent the request processing needed to serve the site.</p>
      <h2 className="text-xl font-medium">Your choices</h2>
      <p>Use “Privacy settings” at the bottom of the page to disable or enable analytics at any time. Disabling stops future optional collection; it does not automatically remove previous records. Previously saved opt-outs remain respected. Do Not Track and Global Privacy Control signals disable optional collection. An explicit preference is stored in your browser; a session-storage marker prevents duplicate custom visits in the same tab and UTC day. No consent or acceptance is inferred from a visit being recorded automatically.</p>
      <p>For privacy questions or deletion requests, contact <a className="underline" href="mailto:tejasmt884@gmail.com">tejasmt884@gmail.com</a>. Provide the approximate date of your visit so the relevant daily records can be located. You do not need to supply more identifying information than necessary.</p>
    </main>
  );
}
