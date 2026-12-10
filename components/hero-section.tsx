"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileText,
  Github,
  Linkedin,
  Mail,
  Phone,
  X,
} from "lucide-react";

declare global {
  interface Window {
    gsap: any;
    ScrollTrigger: any;
    TextPlugin: any;
  }
}

const LINKS = [
  {
    label: "LinkedIn",
    href: "https://linkedin.com/in/tejas26",
    icon: Linkedin,
    external: true,
  },
  {
    label: "GitHub",
    href: "https://github.com/tejas261",
    icon: Github,
    external: true,
  },
  { label: "Email", href: "mailto:tejasmt884@gmail.com", icon: Mail },
];

export default function HeroSection() {
  const [resumePreviewOpen, setResumePreviewOpen] = useState(false);
  const resumeDialogRef = useRef<HTMLDialogElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const line1Ref = useRef<HTMLParagraphElement>(null);
  const line2Ref = useRef<HTMLParagraphElement>(null);
  const line3Ref = useRef<HTMLParagraphElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = resumeDialogRef.current;
    if (resumePreviewOpen && dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [resumePreviewOpen]);

  useEffect(() => {
    const checkGSAP = setInterval(() => {
      if (window.gsap && window.ScrollTrigger && window.TextPlugin) {
        clearInterval(checkGSAP);
        const gsap = window.gsap;
        gsap.registerPlugin(window.ScrollTrigger, window.TextPlugin);

        gsap.fromTo(
          nameRef.current,
          { opacity: 0, y: -40 },
          { opacity: 1, y: 0, duration: 1.2, ease: "power3.out" }
        );

        const tl = gsap.timeline();

        tl.to(line1Ref.current, {
          duration: 1.2,
          text: "SDE 1 at Fynd,",
          ease: "none",
          delay: 0.7,
        })
          .to(line2Ref.current, {
            duration: 1.6,
            text: "crafting full-stack experiences with Next.js, TypeScript,",
            ease: "none",
            delay: 0.25,
          })
          .to(line3Ref.current, {
            duration: 1.2,
            text: "and modern web technologies.",
            ease: "none",
            delay: 0.25,
          });

        gsap.fromTo(
          linksRef.current?.children || [],
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            stagger: 0.12,
            delay: 2.4,
            ease: "power3.out",
          }
        );

        gsap.to(sectionRef.current, {
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 1,
          },
          y: 200,
          scale: 1.05,
          opacity: 0.5,
        });
      }
    }, 100);

    return () => clearInterval(checkGSAP);
  }, []);

  return (
    <section
      ref={sectionRef}
      className="section hero-section relative flex items-center overflow-hidden"
      id="hello"
    >
      <div className="absolute inset-0 bg-linear-to-r from-background/95 via-background/70 to-transparent" />
      <div className="absolute inset-0 bg-background/40" />

      {/* Blueprint frame — mono labels + corner ticks */}
      <div className="pointer-events-none absolute inset-0 z-10 hidden md:block">
        <span className="journey-mono-label absolute left-[4.5%] top-8 text-muted-foreground">
          01 — hello
        </span>
        <span className="journey-mono-label absolute right-[4.5%] top-8 text-muted-foreground">
          Bengaluru, IN
        </span>
        <span className="journey-mono-label absolute left-[4.5%] top-14 text-[oklch(0.4_0_0)]">
          portfolio · 2026
        </span>
        <span className="absolute left-[2%] top-[6%] text-white/25">+</span>
        <span className="absolute right-[2%] top-[6%] text-white/25">+</span>
        <span className="absolute bottom-[6%] left-[2%] text-white/25">+</span>
        <span className="absolute bottom-[6%] right-[2%] text-white/25">+</span>
      </div>

      <div className="relative z-10 max-w-3xl px-6 md:px-[4.5%]">
        <h1
          ref={nameRef}
          className="mb-8 font-sans text-7xl font-black tracking-tighter text-foreground md:text-9xl"
        >
          TEJAS{" "}
          <span
            className="text-transparent"
            style={{ WebkitTextStroke: "2px rgba(255, 255, 255, 0.75)" }}
          >
            MAHADEV
          </span>
        </h1>

        <div className="mb-12 space-y-2 text-lg leading-relaxed text-foreground md:text-xl">
          <p ref={line1Ref} className="min-h-7" />
          <p ref={line2Ref} className="min-h-7" />
          <p ref={line3Ref} className="min-h-7" />
        </div>

        <div ref={linksRef} className="flex flex-wrap items-center gap-3">
          {LINKS.map(({ label, href, icon: Icon, external }) => (
            <a
              key={label}
              href={href}
              {...(external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="group flex items-center gap-2.5 rounded-full border border-border bg-card/40 px-5 py-2.5 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-black"
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </a>
          ))}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setResumePreviewOpen(true)}
            className="group flex items-center gap-2.5 rounded-full border border-border bg-card/40 px-5 py-2.5 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-black"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Resume</span>
          </button>
          <a
            href="tel:+917411545570"
            className="group flex items-center gap-2.5 rounded-full border border-border bg-card/40 px-5 py-2.5 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-black md:hidden"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Call</span>
          </a>
        </div>
      </div>

      <dialog
        ref={resumeDialogRef}
        aria-labelledby="resume-preview-title"
        onClose={() => setResumePreviewOpen(false)}
        className="m-auto h-[min(96dvh,1000px)] w-[min(98vw,1180px)] max-w-none overflow-hidden rounded-2xl border border-white/15 bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/80"
      >
        <div className="flex h-full min-h-0 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-6">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Document
              </p>
              <h2 id="resume-preview-title" className="text-base font-semibold">
                Resume preview
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/api/resume?download=1"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 font-mono text-xs uppercase tracking-[0.12em] text-black transition-colors hover:bg-white/85"
              >
                <Download className="h-4 w-4" />
                <span>Download PDF</span>
              </a>
              <button
                type="button"
                aria-label="Close resume preview"
                onClick={() => resumeDialogRef.current?.close()}
                className="inline-flex size-10 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-white hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>
          {resumePreviewOpen && (
            <iframe
              title="Resume PDF preview"
              src="/api/resume"
              className="min-h-0 flex-1 bg-white"
            />
          )}
        </div>
      </dialog>

      {/* Scroll cue */}
      <div className="absolute bottom-8 left-6 z-10 flex items-center gap-3 md:left-[4.5%]">
        <span className="journey-mono-label text-muted-foreground">scroll</span>
        <span className="relative block h-px w-16 overflow-hidden bg-white/15">
          <span className="hero-scroll-dash absolute inset-y-0 left-0 w-6 bg-white/70" />
        </span>
      </div>

      <style jsx>{`
        .hero-section {
          background-image: url("/hero-bg1.png");
          background-size: cover;
          background-position: right;
        }
        @media (max-width: 1024px) {
          .hero-section {
            background-image: url("/hero-mobile.png");
            background-size: cover;
            background-position: center;
          }
        }
        .hero-scroll-dash {
          animation: hero-dash 2.2s ease-in-out infinite;
        }
        @keyframes hero-dash {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(400%);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-scroll-dash {
            animation: none;
          }
        }
      `}</style>
    </section>
  );
}
