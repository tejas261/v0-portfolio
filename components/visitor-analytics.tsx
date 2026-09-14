"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import { consentVersion } from "@/lib/visitors/types";

type Choice = "accepted" | "declined" | null;

export default function VisitorAnalytics({ enabled, storeIp }: { enabled: boolean; storeIp: boolean }) {
  const pathname = usePathname();
  const [choice, setChoice] = useState<Choice>(null);
  const [loadedPreference, setLoadedPreference] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [privacySignal, setPrivacySignal] = useState(false);
  const sent = useRef(new Set<string>());
  const allowed = useRef(false);
  const version = consentVersion(enabled && storeIp);
  const preferenceKey = `portfolio:${version}`;
  const isAdmin = pathname.startsWith("/admin");
  const ready = loadedPreference === preferenceKey;
  allowed.current = ready && choice === "accepted" && !privacySignal && !isAdmin;

  useEffect(() => {
    const optedOut = navigator.doNotTrack === "1"
      || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
    setPrivacySignal(optedOut);
    try {
      const saved = localStorage.getItem(preferenceKey);
      setChoice(optedOut ? "declined" : saved === "accepted" || saved === "declined" ? saved : null);
    } catch {
      setChoice(optedOut ? "declined" : null);
    }
    setLoadedPreference(preferenceKey);
    const synchronize = (event: StorageEvent) => {
      if (event.key === preferenceKey) {
        setChoice(optedOut ? "declined" : event.newValue === "accepted" ? "accepted" : "declined");
      }
    };
    window.addEventListener("storage", synchronize);
    return () => window.removeEventListener("storage", synchronize);
  }, [preferenceKey]);

  useEffect(() => {
    if (!ready || !enabled || choice !== "accepted" || privacySignal || pathname !== "/") return;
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
      body: JSON.stringify({ path: pathname, referrer: document.referrer, consent: version }),
      keepalive: true,
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  }, [choice, enabled, pathname, privacySignal, ready, version]);

  function choose(next: Exclude<Choice, null>) {
    setChoice(next);
    setShowSettings(false);
    try {
      localStorage.setItem(preferenceKey, next);
    } catch {}
  }

  if (!ready || isAdmin) return null;
  return (
    <>
      {choice === "accepted" && !privacySignal && (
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
      {(choice === null || showSettings) && (
        <aside aria-label="Optional analytics preferences" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-2xl border border-border bg-background p-5 text-sm shadow-2xl">
          <h2 className="mb-2 font-semibold">Help improve this portfolio?</h2>
          <p className="text-muted-foreground">
            With your permission, analytics uses your IP to estimate location and records visits,
            browser, device, language, and referring website.
            {enabled && storeIp ? " Your full IP address is also stored, with a 30-day reporting window and daily cleanup." : " The custom visitor log does not store your full IP address."}
            {" "}<Link href="/privacy" className="underline">Read the privacy notice</Link>.
          </p>
          {privacySignal && <p className="mt-3 text-muted-foreground">Your browser privacy preference is enabled. Optional tracking stays off.</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className="rounded-lg border border-border px-4 py-2" onClick={() => choose("declined")}>Decline</button>
            <button type="button" disabled={privacySignal} className="rounded-lg border border-border px-4 py-2 disabled:opacity-40" onClick={() => choose("accepted")}>Allow analytics</button>
          </div>
        </aside>
      )}
    </>
  );
}
