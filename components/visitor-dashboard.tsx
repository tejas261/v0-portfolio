"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity, ArrowLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight,
  Download, Globe2, Info, KeyRound, LayoutDashboard, LoaderCircle, LockKeyhole,
  MapPin, Monitor, RefreshCw, Search, ShieldCheck, Smartphone, Trash2, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { countryName, filterVisitors, visitorInsights } from "@/lib/visitors/report";
import { RETENTION_DAYS, type VisitorReport } from "@/lib/visitors/types";

const PAGE_SIZE = 20;

export default function VisitorDashboard() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<VisitorReport | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"load" | "delete" | null>(null);
  const [tab, setTab] = useState("overview");
  const [query, setQuery] = useState("");
  const [device, setDevice] = useState("all");
  const [page, setPage] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => { activeRequest.current?.abort(); }, []);

  function authorizationHeader() {
    const bytes = new TextEncoder().encode(`${username.trim()}:${password}`);
    return `Basic ${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))}`;
  }

  async function loadReport(selectedDate = date) {
    if (!username.trim() || !password) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    setDate(selectedDate);
    setBusy("load");
    setError("");
    setReport(null);
    try {
      const response = await fetch(`/api/admin/visitors?date=${encodeURIComponent(selectedDate)}`, {
        headers: { Authorization: authorizationHeader() },
        cache: "no-store",
        signal: controller.signal,
      });
      if (activeRequest.current !== controller || controller.signal.aborted) return;
      if (response.status === 401) {
        setUnlocked(false);
        setPassword("");
        throw new Error("Your credentials are no longer accepted. Please sign in again.");
      }
      if (!response.ok) throw new Error(response.status === 400
        ? "Choose a valid date within the last 30 UTC days."
        : "Storage isn't available. Check DB_URL and the database migration, or try again shortly.");
      const data = await response.json();
      if (activeRequest.current !== controller || controller.signal.aborted) return;
      if (!Array.isArray(data?.events) || !data?.summary) throw new Error("The visitor report could not be read.");
      setReport(data);
      setUnlocked(true);
      setPage(1);
    } catch (failure) {
      if (activeRequest.current === controller) {
        setError(failure instanceof Error && failure.name !== "AbortError" ? failure.message : "Request timed out. Please try again.");
      }
    } finally {
      clearTimeout(timeout);
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setBusy(null);
      }
    }
  }

  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (busy || !username.trim() || !password) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    setBusy("load");
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { Authorization: authorizationHeader() },
        cache: "no-store",
        signal: controller.signal,
      });
      if (activeRequest.current !== controller || controller.signal.aborted) return;
      if (!response.ok) throw new Error(response.status === 401
        ? "Invalid username or password. Please try again."
        : "Sign-in is temporarily unavailable. Please try again.");
      setUnlocked(true);
      void loadReport();
    } catch (failure) {
      if (activeRequest.current === controller) {
        setError(failure instanceof Error && failure.name !== "AbortError" ? failure.message : "Sign-in timed out. Please try again.");
      }
    } finally {
      clearTimeout(timeout);
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setBusy(null);
      }
    }
  }

  function lock() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setUsername("");
    setPassword("");
    setReport(null);
    setUnlocked(false);
    setError("");
    setBusy(null);
    setQuery("");
    setConfirmDelete(false);
  }

  function exportReport() {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `visitors-${report.date}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function removeDay() {
    if (!report || busy) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    setBusy("delete");
    setError("");
    try {
      const response = await fetch(`/api/admin/visitors?date=${report.date}`, {
        method: "DELETE",
        headers: { Authorization: authorizationHeader() },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Unable to delete these records. Please retry.");
      if (activeRequest.current !== controller) return;
      setReport({ ...report, events: [], summary: { visits: 0, approximateVisitors: 0, countries: 0, mobileVisits: 0 } });
      setConfirmDelete(false);
    } catch {
      if (activeRequest.current === controller) setError("The deletion could not be confirmed. Refresh and try again.");
    } finally {
      clearTimeout(timeout);
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setBusy(null);
      }
    }
  }

  const insights = visitorInsights(report?.events || []);
  const filtered = filterVisitors(report?.events || [], query, device);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hourlyMax = Math.max(1, ...insights.hourly.map((hour) => hour.visits));
  const today = new Date().toISOString().slice(0, 10);
  const earliest = new Date(Date.parse(`${today}T00:00:00Z`) - (RETENTION_DAYS - 1) * 86400000).toISOString().slice(0, 10);
  const stats = [
    { label: "Recorded visits", value: report?.summary.visits, detail: "Recorded homepage visits", icon: Activity },
    { label: "Approx. visitors", value: report?.summary.approximateVisitors, detail: "Distinct daily network IDs", icon: Users },
    { label: "Countries", value: report?.summary.countries, detail: "Based on IP location", icon: Globe2 },
    { label: "Mobile & tablet", value: report?.summary.mobileVisits, detail: "Visits on smaller devices", icon: Smartphone },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 md:px-8">
          <Link href="/" className="flex items-center gap-3 text-sm font-medium">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground">tm.</span>
            <span>Portfolio <span className="ml-2 font-normal text-muted-foreground">/ Insights</span></span>
          </Link>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="hidden gap-1.5 px-3 py-1.5 sm:inline-flex"><ShieldCheck className="size-3" /> Private workspace</Badge>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/resume"><ArrowUpRight /> Resume manager</Link>
            </Button>
            {unlocked && <Button variant="ghost" size="sm" onClick={lock}><LockKeyhole /> Lock</Button>}
          </div>
        </div>
      </header>

      {!unlocked ? (
        <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center gap-6 px-5 py-16">
          <div className="space-y-3 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-border bg-muted/20"><LayoutDashboard className="size-6" /></span>
            <h1 className="text-3xl font-semibold tracking-tight">Know your audience.</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">A private look at who visits your portfolio,<br />where they come from, and how they find you.</p>
          </div>
          <Card>
            <CardHeader><CardTitle>Sign in to your insights</CardTitle><CardDescription>Enter your admin username and password.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={unlock} className="space-y-4">
                <label htmlFor="admin-username" className="block text-sm font-medium">Username</label>
                <div className="relative"><Users className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="admin-username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Enter your username" className="h-10 pl-10" value={username} maxLength={128} disabled={Boolean(busy)} onChange={(event) => setUsername(event.target.value)} required /></div>
                <label htmlFor="admin-password" className="block text-sm font-medium">Password</label>
                <div className="relative"><KeyRound className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input id="admin-password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" className="h-10 pl-10" value={password} maxLength={1024} disabled={Boolean(busy)} onChange={(event) => setPassword(event.target.value)} required /></div>
                {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
                <Button className="w-full" type="submit" disabled={Boolean(busy) || !username.trim() || !password}>{busy ? <LoaderCircle className="animate-spin" /> : <LockKeyhole />}{busy ? "Signing in…" : "Sign in"}</Button>
              </form>
            </CardContent>
          </Card>
          <p className="flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="mt-0.5 size-3.5 shrink-0" />Credentials stay in this tab’s memory.<br />The app never saves them in browser storage.</p>
          <Button asChild variant="ghost" size="sm" className="mx-auto"><Link href="/"><ArrowLeft /> Back to portfolio</Link></Button>
        </div>
      ) : (
        <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 md:px-8 md:py-10">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div><p className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Your audience, at a glance</p><h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Visitor insights</h1><p className="mt-2 text-sm text-muted-foreground">Understand the people finding your work.</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="report-date" className="sr-only">Report date in UTC</label>
              <div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input id="report-date" type="date" className="w-44 pl-9 [color-scheme:dark]" value={date} min={earliest} max={today} disabled={Boolean(busy)} onChange={(event) => { if (event.target.value) void loadReport(event.target.value); }} /></div>
              <Button variant="outline" disabled={Boolean(busy)} onClick={() => void loadReport(today)}>Today</Button>
              <Button variant="outline" size="icon" aria-label="Refresh visitor data" disabled={Boolean(busy)} onClick={() => void loadReport()}><RefreshCw className={busy === "load" ? "animate-spin" : ""} /></Button>
              <Button variant="outline" disabled={!report || Boolean(busy)} onClick={exportReport}><Download /> Export</Button>
            </div>
          </div>

          {error && <div role="alert" className="rounded-xl border border-red-400/30 bg-red-400/5 px-5 py-4 text-sm text-red-300">{error}</div>}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => <Card key={stat.label} className="gap-4"><CardHeader className="flex flex-row items-center justify-between space-y-0"><CardDescription>{stat.label}</CardDescription><stat.icon className="size-4 text-muted-foreground" /></CardHeader><CardContent>{!report ? <Skeleton className="h-10 w-20 bg-muted" /> : <p className="font-sans text-4xl font-semibold tabular-nums tracking-tight">{stat.value?.toLocaleString()}</p>}<p className="mt-2 text-xs text-muted-foreground">{stat.detail}</p></CardContent></Card>)}
          </div>

          <Tabs value={tab} onValueChange={setTab} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList><TabsTrigger value="overview"><LayoutDashboard className="mr-1.5 size-4" /> Overview</TabsTrigger><TabsTrigger value="visitors"><Users className="mr-1.5 size-4" /> Visitor log</TabsTrigger></TabsList>
              <span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="size-1.5 rounded-full bg-emerald-400" /> {report ? `Snapshot · ${report.date} UTC` : "Fetching records…"}</span>
            </div>

            <TabsContent value="overview" className="space-y-6">
              <Card><CardHeader><CardTitle>Visits throughout the day</CardTitle><CardDescription>Recorded visits by hour, in UTC. Every bar is a real count.</CardDescription></CardHeader><CardContent>
                {!report ? <Skeleton className="h-44 w-full bg-muted/30" /> : report.events.length ? <>
                  <div className="flex h-44 items-end gap-1.5" role="img" aria-label={insights.hourly.map((hour) => `${hour.hour}:00 UTC: ${hour.visits} visits`).join("; ")}>
                    {insights.hourly.map((hour) => <div key={hour.hour} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${hour.hour.toString().padStart(2, "0")}:00 UTC · ${hour.visits} visits`}><div className="w-full rounded-t bg-white/75 transition-colors group-hover:bg-white motion-reduce:transition-none" style={{ height: hour.visits ? `${Math.max(4, hour.visits / hourlyMax * 100)}%` : "2px", opacity: hour.visits ? 1 : 0.15 }} /><span className="pointer-events-none absolute inset-x-0 bottom-full hidden pb-1 text-center text-xs group-hover:block">{hour.visits}</span></div>)}
                  </div><div className="mt-3 flex justify-between font-mono text-[10px] text-muted-foreground"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
                </> : <div className="flex h-44 flex-col items-center justify-center gap-3 text-center"><Activity className="size-7 text-muted-foreground" /><p className="text-sm font-medium">No visits recorded yet</p><p className="max-w-sm text-xs text-muted-foreground">Try another date, or open your portfolio to record a visit when analytics is enabled.</p></div>}
              </CardContent></Card>
              <div className="grid gap-6 md:grid-cols-2">
                {[
                  { title: "Where visitors are", description: "Top countries · approximate IP location", entries: insights.countries, icon: Globe2, country: true },
                  { title: "How they found you", description: "Top referring websites · domain only", entries: insights.referrers, icon: ArrowUpRight, country: false },
                ].map((group) => <Card key={group.title}><CardHeader><CardTitle className="flex items-center gap-2"><group.icon className="size-4 text-muted-foreground" />{group.title}</CardTitle><CardDescription>{group.description}</CardDescription></CardHeader><CardContent className="space-y-5">
                  {!report ? <Skeleton className="h-28 bg-muted/30" /> : !group.entries.length ? <p className="py-8 text-center text-sm text-muted-foreground">Data will appear after your first recorded visit.</p> : group.entries.map((entry) => <div key={entry.name}><div className="mb-2 flex justify-between gap-3 text-sm"><span className="truncate">{group.country ? countryName(entry.name) : entry.name}</span><span className="font-mono text-xs text-muted-foreground">{entry.count} <span className="ml-2">{Math.round(entry.count / report.summary.visits * 100)}%</span></span></div><div className="h-1.5 rounded-full bg-muted/40"><div className="h-full rounded-full bg-white/65" style={{ width: `${entry.count / report.summary.visits * 100}%` }} /></div></div>)}
                </CardContent></Card>)}
              </div>
              <Card className="gap-0"><CardContent className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"><div><p className="font-medium">Take a closer look</p><p className="mt-1 text-sm text-muted-foreground">Explore locations, devices, and individual visit records.</p></div><Button variant="outline" onClick={() => setTab("visitors")}>Open visitor log <ArrowUpRight /></Button></CardContent></Card>
            </TabsContent>

            <TabsContent value="visitors">
              <Card className="gap-0 overflow-hidden"><CardHeader className="gap-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle>Visitor log</CardTitle><CardDescription className="mt-2">Search the visits behind your numbers.</CardDescription></div><Badge variant="secondary">{filtered.length} matching records</Badge></div>
                <div className="flex flex-col justify-between gap-3 sm:flex-row"><div className="relative sm:w-80"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Search visitor records" placeholder="Search city, IP, browser, referrer…" className="pl-9" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></div><div className="flex gap-1">{["all", "desktop", "mobile"].map((option) => <Button key={option} size="sm" variant={device === option ? "secondary" : "ghost"} aria-pressed={device === option} onClick={() => { setDevice(option); setPage(1); }}>{option === "all" ? "All devices" : option === "desktop" ? "Desktop" : "Mobile / tablet"}</Button>)}</div></div>
              </CardHeader>
                <Table><TableHeader className="bg-muted/20"><TableRow>{["Visitor", "Location", "Device & browser", "Source", "Time (UTC)"].map((heading) => <TableHead key={heading} className="px-6 py-4 text-xs">{heading}</TableHead>)}</TableRow></TableHeader><TableBody>
                  {!report ? Array.from({ length: 5 }, (_, index) => <TableRow key={index}><TableCell colSpan={5} className="px-6"><Skeleton className="h-10 bg-muted/30" /></TableCell></TableRow>) : rows.map((event) => <TableRow key={event.id}>
                    <TableCell className="px-6 py-4"><p className="font-mono text-xs">{event.ip || `${event.visitorId.slice(0, 12)}…`}</p><Badge variant="outline" className="mt-1.5 text-[10px]">{event.ip ? "Full IP" : "Daily ID"}</Badge></TableCell>
                    <TableCell className="px-6"><p className="flex items-center gap-1.5 text-sm"><MapPin className="size-3 text-muted-foreground" />{event.country ? countryName(event.country) : "Unknown"}</p><p className="mt-1 text-xs text-muted-foreground">{[event.city, event.region].filter(Boolean).join(", ") || "Location unavailable"}</p></TableCell>
                    <TableCell className="px-6"><p className="flex items-center gap-2">{event.device === "mobile" || event.device === "tablet" ? <Smartphone className="size-3.5 text-muted-foreground" /> : <Monitor className="size-3.5 text-muted-foreground" />}{event.browser}</p><p className="mt-1 text-xs text-muted-foreground">{event.os} · {event.device}</p></TableCell>
                    <TableCell className="max-w-52 truncate px-6 text-xs" title={event.referrer || "Direct / unknown"}>{event.referrer || <span className="text-muted-foreground">Direct / unknown</span>}</TableCell>
                    <TableCell className="px-6 font-mono text-xs">{event.visitedAt.slice(11, 19)}</TableCell>
                  </TableRow>)}
                  {report && !rows.length && <TableRow><TableCell colSpan={5} className="h-40 text-center"><Search className="mx-auto mb-3 size-6 text-muted-foreground" /><p className="font-medium">{report.events.length ? "No matching visitors" : "No visits for this date"}</p><p className="mt-1 text-xs text-muted-foreground">{report.events.length ? "Try another search or device filter." : "Choose another date or check your tracking setup."}</p></TableCell></TableRow>}
                </TableBody></Table>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-4 text-xs text-muted-foreground"><span>{filtered.length ? `${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} of ${filtered.length} records` : "0 records"}</span><div className="flex items-center gap-3"><span>Page {currentPage} of {pageCount}</span><Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon-sm" aria-label="Next page" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight /></Button></div></div>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="flex flex-col justify-between gap-4 border-t border-border pt-5 sm:flex-row sm:items-center">
            <p className="flex max-w-2xl items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" />Visits with analytics enabled. Limited to 1,000 records/day with a 30-day reporting window and daily cleanup. Shared IPs and VPNs affect visitor counts; these are not identified people.</p>
            <Button variant="ghost" size="sm" className="shrink-0 text-red-300 hover:bg-red-400/10 hover:text-red-200" disabled={!report?.events.length || Boolean(busy)} onClick={() => setConfirmDelete(true)}><Trash2 /> Delete this day</Button>
          </div>
        </div>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={(open) => { if (busy !== "delete") setConfirmDelete(open); }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this day’s visitor data?</AlertDialogTitle><AlertDialogDescription>This permanently removes {report?.events.length || 0} recorded visits for {report?.date} (UTC). Previously downloaded exports are not affected. This cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy === "delete"}>Keep records</AlertDialogCancel><AlertDialogAction className="bg-red-500 text-white hover:bg-red-600" disabled={busy === "delete"} onClick={(event) => { event.preventDefault(); void removeDay(); }}>{busy === "delete" ? <LoaderCircle className="animate-spin" /> : <Trash2 />} Delete records</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
