"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { collectionVersion } from "@/lib/visitors/types";

type Choice = "enabled" | "disabled";

const PREFERENCE_KEY = "portfolio:analytics-preference";
const LEGACY_PREFERENCE_KEYS = ["portfolio:visitors-v1-hashed-ip", "portfolio:visitors-v1-raw-ip"];

function readChoice(): Choice {
  try {
    const saved = localStorage.getItem(PREFERENCE_KEY);
    if (saved === "enabled" || saved === "disabled") return saved;
    if (LEGACY_PREFERENCE_KEYS.some((key) => localStorage.getItem(key) === "declined")) return "disabled";
  } catch {}
  return "enabled";
}

export default function VisitorAnalytics({ enabled, storeIp }: { enabled: boolean; storeIp: boolean }) {
  const pathname = usePathname();
  const [choice, setChoice] = useState<Choice>("disabled");
  const [ready, setReady] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [privacySignal, setPrivacySignal] = useState(false);
  const sent = useRef(new Set<string>());
  const allowed = useRef(false);
  const version = collectionVersion(enabled && storeIp);
  const isAdmin = pathname.startsWith("/admin");
  allowed.current = ready && choice === "enabled" && !privacySignal && !isAdmin;

  useEffect(() => {
    const optedOut = navigator.doNotTrack === "1"
      || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
    setPrivacySignal(optedOut);
    setChoice(optedOut ? "disabled" : readChoice());
    setReady(true);
    const synchronize = (event: StorageEvent) => {
      if (event.key === PREFERENCE_KEY || event.key === null || LEGACY_PREFERENCE_KEYS.includes(event.key)) {
        setChoice(optedOut ? "disabled" : readChoice());
      }
    };
    window.addEventListener("storage", synchronize);
    return () => window.removeEventListener("storage", synchronize);
  }, []);

  useEffect(() => {
    if (!ready || !enabled || choice !== "enabled" || privacySignal || pathname !== "/") return;
    const visitKey = `portfolio:visit:${version}:${new Date().toISOString().slice(0, 10)}:${pathname}`;
    if (sent.current.has(visitKey)) return;
    try {
      if (sessionStorage.getItem(visitKey)) return;
      sessionStorage.setItem(visitKey, "1");
    } catch {}
    sent.current.add(visitKey);
    void fetch("/api/visitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname, referrer: document.referrer, collectionVersion: version }),
      keepalive: true,
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  }, [choice, enabled, pathname, privacySignal, ready, version]);

  function choose(next: Choice) {
    setChoice(next);
    setShowSettings(false);
    try {
      localStorage.setItem(PREFERENCE_KEY, next);
    } catch {}
  }

  if (!ready || isAdmin) return null;
  return (
    <>
      {choice === "enabled" && !privacySignal && (
        <Analytics beforeSend={(event) => {
          if (!allowed.current) return null;
          try {
            const url = new URL(event.url);
            if (url.pathname !== "/") return null;
            return { ...event, url: `${url.origin}${url.pathname}` };
          } catch {
            return null;
          }
        }} />
      )}
      <div className="border-t border-border px-6 py-4 text-center text-xs text-muted-foreground">
        <button type="button" className="underline underline-offset-4" onClick={() => setShowSettings(true)}>
          Privacy settings
        </button>
        <span className="mx-3">·</span>
        <Link href="/privacy" className="underline underline-offset-4">Privacy notice</Link>
      </div>
      {showSettings && (
        <aside aria-label="Optional analytics preferences" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-2xl border border-border bg-background p-5 text-sm shadow-2xl">
          <h2 className="mb-2 font-semibold">Analytics settings</h2>
          <p className="text-muted-foreground">
            Analytics runs by default and uses your IP to estimate location and records visits,
            browser, device, language, and referring website. You can turn it off here.
            {enabled && storeIp ? " Your full IP address is also stored, with a 30-day reporting window and daily cleanup." : " The custom visitor log does not store your full IP address."}
            {" "}<Link href="/privacy" className="underline">Read the privacy notice</Link>.
          </p>
          {privacySignal && <p className="mt-3 text-muted-foreground">Your browser privacy preference is enabled. Optional tracking stays off.</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="rounded-lg border border-border px-4 py-2" onClick={() => choose("disabled")}>Disable analytics</button>
            <button type="button" disabled={privacySignal} className="rounded-lg border border-border px-4 py-2 disabled:opacity-40" onClick={() => choose("enabled")}>Enable analytics</button>
            <button type="button" className="px-4 py-2 text-muted-foreground" onClick={() => setShowSettings(false)}>Close</button>
          </div>
        </aside>
      )}
    </>
  );
}
