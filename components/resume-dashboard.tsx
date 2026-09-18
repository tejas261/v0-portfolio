"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileText,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type UploadResult = {
  ok: true;
  path: string;
  bytes: number;
  indexedChunks?: number;
  updatedAt: string;
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ResumeDashboard() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [busy, setBusy] = useState<"auth" | "upload" | null>(null);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [lastUpload, setLastUpload] = useState<UploadResult | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => () => { activeRequest.current?.abort(); }, []);

  function authorizationHeader() {
    const bytes = new TextEncoder().encode(`${username.trim()}:${password}`);
    return `Basic ${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))}`;
  }

  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (busy || !username.trim() || !password) return;

    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    setBusy("auth");
    setError("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { Authorization: authorizationHeader() },
        cache: "no-store",
        signal: controller.signal,
      });

      if (activeRequest.current !== controller || controller.signal.aborted) return;
      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? "Invalid username or password. Please try again."
            : "Sign-in is temporarily unavailable. Please try again."
        );
      }

      setUnlocked(true);
    } catch (failure) {
      if (activeRequest.current === controller) {
        setError(
          failure instanceof Error && failure.name !== "AbortError"
            ? failure.message
            : "Sign-in timed out. Please try again."
        );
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
    setUnlocked(false);
    setBusy(null);
    setError("");
    setSelectedFile(null);
    setLastUpload(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function uploadResume(event: FormEvent) {
    event.preventDefault();
    if (busy || !selectedFile) return;

    const formData = new FormData();
    formData.append("file", selectedFile);

    const controller = new AbortController();
    activeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    setBusy("upload");
    setError("");

    try {
      const response = await fetch("/api/admin/resume", {
        method: "POST",
        headers: { Authorization: authorizationHeader() },
        body: formData,
        cache: "no-store",
        signal: controller.signal,
      });

      if (activeRequest.current !== controller || controller.signal.aborted) return;

      const data = await response.json().catch(() => null);
      if (response.status === 401) {
        setUnlocked(false);
        setPassword("");
        throw new Error("Your credentials are no longer accepted. Please sign in again.");
      }
      if (!response.ok || !data?.ok) {
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : "Resume upload failed. Please try again."
        );
      }

      setLastUpload(data as UploadResult);
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (failure) {
      if (activeRequest.current === controller) {
        setError(
          failure instanceof Error && failure.name !== "AbortError"
            ? failure.message
            : "Upload timed out. Please try again."
        );
      }
    } finally {
      clearTimeout(timeout);
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setBusy(null);
      }
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 md:px-8">
          <Link href="/" className="flex items-center gap-3 text-sm font-medium">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground">tm.</span>
            <span>Portfolio <span className="ml-2 font-normal text-muted-foreground">/ Resume</span></span>
          </Link>
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/visitors"><ArrowUpRight /> Visitor insights</Link>
            </Button>
            {unlocked && <Button variant="ghost" size="sm" onClick={lock}><LockKeyhole /> Lock</Button>}
          </div>
        </div>
      </header>

      {!unlocked ? (
        <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center gap-6 px-5 py-16">
          <div className="space-y-3 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-border bg-muted/20">
              <LayoutDashboard className="size-6" />
            </span>
            <h1 className="text-3xl font-semibold tracking-tight">Update your resume.</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              A private upload console for the PDF served on your portfolio.
            </p>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Sign in to continue</CardTitle>
              <CardDescription>Use the same admin username and password as visitor insights.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={unlock} className="space-y-4">
                <label htmlFor="resume-admin-username" className="block text-sm font-medium">Username</label>
                <div className="relative">
                  <Users className="absolute left-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="resume-admin-username"
                    name="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="Enter your username"
                    className="h-10 pl-10"
                    value={username}
                    maxLength={128}
                    disabled={Boolean(busy)}
                    onChange={(event) => setUsername(event.target.value)}
                    required
                  />
                </div>
                <label htmlFor="resume-admin-password" className="block text-sm font-medium">Password</label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="resume-admin-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="h-10 pl-10"
                    value={password}
                    maxLength={1024}
                    disabled={Boolean(busy)}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </div>
                {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
                <Button className="w-full" type="submit" disabled={Boolean(busy) || !username.trim() || !password}>
                  {busy === "auth" ? <LoaderCircle className="animate-spin" /> : <LockKeyhole />}
                  {busy === "auth" ? "Signing in…" : "Sign in"}
                </Button>
              </form>
            </CardContent>
          </Card>
          <p className="flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            Credentials stay in this tab’s memory only.
          </p>
          <Button asChild variant="ghost" size="sm" className="mx-auto">
            <Link href="/"><ArrowLeft /> Back to portfolio</Link>
          </Button>
        </div>
      ) : (
        <div className="mx-auto max-w-5xl space-y-8 px-5 py-8 md:px-8 md:py-10">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Private workspace</p>
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Resume manager</h1>
              <p className="mt-2 text-sm text-muted-foreground">Upload a new PDF and refresh the portfolio resume index in one step.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline">
                <Link href="/api/resume" target="_blank" rel="noreferrer"><FileText /> Open current resume</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/api/resume?download=1"><Download /> Download current PDF</Link>
              </Button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-red-400/30 bg-red-400/5 px-5 py-4 text-sm text-red-300">
              {error}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(20rem,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>Upload a new resume</CardTitle>
                <CardDescription>Send a PDF file. The server validates it, updates the stored file, and rebuilds the chat index.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={uploadResume} className="space-y-5">
                  <label
                    htmlFor="resume-file"
                    className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-10 text-center transition-colors hover:bg-muted/30"
                  >
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-background">
                      <Upload className="size-5" />
                    </span>
                    <div className="space-y-1">
                      <p className="font-medium">Choose a PDF file</p>
                      <p className="text-sm text-muted-foreground">Maximum size follows `RESUME_MAX_BYTES` on the server, defaulting to 10 MB.</p>
                    </div>
                    <input
                      id="resume-file"
                      ref={fileInput}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="sr-only"
                      disabled={busy === "upload"}
                      onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
                    />
                  </label>

                  <div className="rounded-xl border border-border bg-muted/10 px-4 py-3 text-sm">
                    {selectedFile ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="flex items-center gap-2 font-medium">
                          <FileText className="size-4 text-muted-foreground" />
                          {selectedFile.name}
                        </span>
                        <span className="text-muted-foreground">{formatBytes(selectedFile.size)}</span>
                      </div>
                    ) : (
                      <p className="text-muted-foreground">No file selected yet.</p>
                    )}
                  </div>

                  <Button type="submit" disabled={busy === "upload" || !selectedFile}>
                    {busy === "upload" ? <LoaderCircle className="animate-spin" /> : <Upload />}
                    {busy === "upload" ? "Uploading…" : "Upload resume"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Latest upload</CardTitle>
                <CardDescription>Status from the most recent successful update in this tab.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {lastUpload ? (
                  <>
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 text-sm">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" />
                      <div>
                        <p className="font-medium text-emerald-100">Resume updated successfully.</p>
                        <p className="mt-1 text-emerald-200/80">The new file is now live and the portfolio index has been refreshed.</p>
                      </div>
                    </div>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-muted-foreground">Uploaded size</span>
                        <span className="font-medium">{formatBytes(lastUpload.bytes)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-muted-foreground">Indexed chunks</span>
                        <span className="font-medium">{lastUpload.indexedChunks ?? "Unavailable"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-muted-foreground">Updated at</span>
                        <span className="font-medium">{new Date(lastUpload.updatedAt).toLocaleString()}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-border bg-muted/10 px-4 py-6 text-sm text-muted-foreground">
                    No upload has been completed in this session yet.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}
