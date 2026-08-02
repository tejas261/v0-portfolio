"use client";

import { useEffect, useRef, useState } from "react";

type JourneyStep = {
  company: string;
  role: string;
  period: string;
  location: string;
  summary: string;
  highlights: string[];
  tags: string[];
  initials: string;
  shot: string;
  img?: string;
  /** object-position for cropped (cover) images, e.g. "center 30%" */
  imgPos?: string;
  mediaAspect: number;
};

// Newest first — the scroll walks backwards from today to where it started.
const journeySteps: JourneyStep[] = [
  {
    company: "Fynd",
    role: "SDE 1",
    period: "Oct 2024 — Present",
    location: "Bengaluru, IN",
    summary:
      "Now building event-driven systems — Next.js on the front, Kafka pipelines and microservices behind — shipping features at platform scale.",
    highlights: [
      "Designing event-driven flows with Kafka across microservices",
      "Shipping full-stack features with Next.js at the platform layer",
      "Coordinating across services to keep releases regression-free",
    ],
    tags: ["Next.js", "Kafka", "Microservices", "TypeScript"],
    initials: "FY",
    shot: "kafka_consumer.ts",
    img: "/fynd-graduate-sde.jpg",
    imgPos: "center 30%",
    mediaAspect: 3 / 2,
  },
  {
    company: "Fynd",
    role: "Fullstack Intern",
    period: "Jul — Sep 2024",
    location: "Bengaluru, IN",
    summary:
      "First taste of production — building UI with Next.js and Tailwind inside a real engineering org, with code reviews, release cycles and users on the other end.",
    highlights: [
      "Shipped responsive UI features with Next.js & Tailwind",
      "Worked in a production codebase with reviews and release cycles",
      "Converted designs into pixel-accurate, reusable components",
    ],
    tags: ["Next.js", "Tailwind", "React", "Git"],
    initials: "FY",
    shot: "fynd_storefront.tsx",
    img: "/fynd-sde1.jpg",
    mediaAspect: 4 / 3,
  },
  {
    company: "VTU",
    role: "B.E. — Computer Science & Engineering",
    period: "2020 — 2024",
    location: "Karnataka, IN",
    summary:
      "Four years of computer science fundamentals — data structures, operating systems, databases — alongside side projects that turned coursework into running code. Graduated with an 8.3 CGPA.",
    highlights: [
      "Graduated with an 8.3 CGPA in Computer Science & Engineering with a FCD",
      "Was awarded a silver medal for academic excellence in my Institute",
      "Built a foundation in DSA, OS, DBMS and computer networks",
      "Side projects that pulled classroom theory into shipped software",
    ],
    tags: ["CS Fundamentals", "DSA", "DBMS", "Projects"],
    initials: "VTU",
    shot: "vtu_degree.pdf",
    img: "/vtu-graduation.jpg",
    mediaAspect: 1,
  },
];

const SECTION_INDEX = "02";
const SECTION_TITLE = "How I got here.";
const SECTION_INTRO =
  "Shipping production systems at Fynd today, a CS degree at VTU where it started — the trail, newest first. The next scroll walks back through it.";

const STEP_VH = 85;
// Extra scroll (in step units) after the last step so the final card fully
// lands and holds while the stage is still pinned.
const TAIL = 0.9;
const STEP_COUNT = journeySteps.length;

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const ramp = (x: number, e0: number, e1: number) =>
  clamp((x - e0) / (e1 - e0), 0, 1);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Rect = { x0: number; x1: number; y0: number; y1: number };

// Panel rectangle for a step: width/height derived from the step's media
// aspect vs the viewport aspect, position alternating left/right with a
// deterministic per-step jitter so the panel glides around the grid.
function panelRect(index: number, viewportAspect: number): Rect {
  const i = journeySteps[index].mediaAspect / viewportAspect;
  const maxW = 0.49;
  const idealH = 0.62;
  const minW = 0.31;

  let h = idealH;
  let w = h * i;
  if (w > maxW) {
    w = maxW;
    h = w / i;
  }
  if (w < minW) {
    w = minW;
    h = w / i;
    if (h > idealH) {
      h = idealH;
      w = h * i;
    }
  }

  const jitter = (((index * 73) % 7) - 3) / 100;
  const cx = index % 2 === 0 ? 0.29 + jitter * 0.35 : 0.71 - jitter * 0.35;
  const cy = 0.55 + jitter * 0.28;
  const x0 = clamp(cx - w / 2, 0.045, 0.955 - w);
  const y0 = clamp(cy - h / 2, 0.22, 0.9 - h);
  return { x0, x1: x0 + w, y0, y1: y0 + h };
}

const V_LINES = [
  "4.5%",
  "calc(var(--px0) * 100%)",
  "calc(var(--px1) * 100%)",
  "95.5%",
];
const H_LINES = [
  "max(13%, 112px)",
  "calc(var(--py0) * 100%)",
  "calc(var(--py1) * 100%)",
  "94%",
];

function SectionHead() {
  return (
    <div className="journey-section-head">
      <span className="journey-section-index">{SECTION_INDEX}</span>
      <div>
        <h2 className="journey-section-title">{SECTION_TITLE}</h2>
        <p className="journey-section-intro">{SECTION_INTRO}</p>
      </div>
    </div>
  );
}

function GatewaySection() {
  // Deliberately not `.section` — that forces min-height: 100vh and leaves a
  // screen of dead space between the headline and the pinned stage below.
  return (
    <section
      className="relative px-6 pb-16 pt-32 md:px-[4.5%] md:pt-40"
      id="journey"
    >
      <SectionHead />
    </section>
  );
}

function JourneyStage() {
  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [away, setAway] = useState(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let smoothed: number | null = null;

    const apply = (progress: number) => {
      const stage = stageRef.current;
      if (!stage) return;
      const set = (key: string, value: string | number) =>
        stage.style.setProperty(key, String(value));

      const viewportAspect =
        window.innerWidth / Math.max(window.innerHeight, 1);
      const base = Math.min(Math.floor(progress), STEP_COUNT - 1);
      const frac = Math.min(progress - base, 1);
      const from = panelRect(base, viewportAspect);
      const to = panelRect(Math.min(base + 1, STEP_COUNT - 1), viewportAspect);
      const eased = 0.35 * frac + 0.65 * smoothstep(frac);
      const rect = {
        x0: lerp(from.x0, to.x0, eased),
        x1: lerp(from.x1, to.x1, eased),
        y0: lerp(from.y0, to.y0, eased),
        y1: lerp(from.y1, to.y1, eased),
      };
      set("--px0", rect.x0);
      set("--px1", rect.x1);
      set("--py0", rect.y0);
      set("--py1", rect.y1);
      set("--drift", eased);

      // Wipe between the current and next tile, in the direction of travel
      const wipe = base < STEP_COUNT - 1 ? ramp(eased, 0.56, 0.76) : 0;
      const movingRight = to.x0 >= from.x0;
      for (let i = 0; i < STEP_COUNT; i++) {
        const visible = i === base || (base < STEP_COUNT - 1 && i === base + 1);
        set(`--tile-${i}`, visible ? 1 : 0);
        let clip = "inset(0% 0% 0% 0%)";
        if (base < STEP_COUNT - 1 && i === base) {
          clip = movingRight
            ? `inset(0% ${wipe * 100}% 0% 0%)`
            : `inset(0% 0% 0% ${wipe * 100}%)`;
        } else if (base < STEP_COUNT - 1 && i === base + 1) {
          clip = movingRight
            ? `inset(0% 0% 0% ${(1 - wipe) * 100}%)`
            : `inset(0% ${(1 - wipe) * 100}% 0% 0%)`;
        }
        set(`--clip-${i}`, clip);
      }

      setActive(wipe < 0.58 ? base : Math.min(base + 1, STEP_COUNT - 1));
      setAway(base < STEP_COUNT - 1 && wipe > 0.08 && wipe < 0.88);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const wrap = wrapRef.current;
      if (!wrap) return;
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;

      const box = wrap.getBoundingClientRect();
      const vh = window.innerHeight;
      if (box.bottom < -vh || box.top > vh * 2) {
        smoothed = null;
        return;
      }
      const scrollable = wrap.offsetHeight - vh;
      const target =
        clamp(-box.top / scrollable, 0, 0.9999) * (STEP_COUNT - 1 + TAIL);
      if (smoothed === null) smoothed = target;
      smoothed += (target - smoothed) * (1 - Math.exp(-10 * dt));
      if (Math.abs(target - smoothed) < 4e-4) smoothed = target;
      apply(smoothed);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const step = journeySteps[active];
  const side = active % 2 === 0 ? "right" : "left";

  return (
    <section
      ref={wrapRef}
      className="journey-stage-wrap"
      style={{ height: `${100 + (STEP_COUNT - 1 + TAIL) * STEP_VH}vh` }}
    >
      <div className="journey-stage" ref={stageRef}>
        <div className="journey-grid" aria-hidden="true">
          {V_LINES.map((left) => (
            <span key={left} className="journey-vline" style={{ left }} />
          ))}
          {H_LINES.map((top) => (
            <span key={top} className="journey-hline" style={{ top }} />
          ))}
          {V_LINES.map((left) =>
            H_LINES.map((top) => (
              <span
                key={`${left}${top}`}
                className="journey-grid-dot"
                style={{ left, top }}
              />
            )),
          )}
        </div>

        <div className="journey-stage-head journey-mono-label">
          {SECTION_INDEX} — how I got here
        </div>
        <div className="journey-stage-counter journey-mono-label">
          {String(active + 1).padStart(2, "0")} /{" "}
          {String(STEP_COUNT).padStart(2, "0")}
        </div>

        <div className="journey-panel">
          {journeySteps.map((s, i) => (
            <div
              key={`${s.company}-${s.role}`}
              className="journey-tile"
              style={{
                opacity: `var(--tile-${i}, ${i === 0 ? 1 : 0})`,
                clipPath: `var(--clip-${i}, inset(0% 0% 0% 0%))`,
              }}
            >
              {s.img ? (
                <img
                  src={s.img}
                  alt={`${s.company} — ${s.role}`}
                  className="journey-tile-img"
                  style={s.imgPos ? { objectPosition: s.imgPos } : undefined}
                />
              ) : (
                <div className="journey-tile-inner">
                  <span className="journey-tile-initials">{s.initials}</span>
                  <span className="journey-mono-label journey-tile-file">
                    {s.shot}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className={`journey-copy side-${side}${away ? " is-away" : ""}`}>
          <div className="journey-copy-inner" key={active}>
            <p className="journey-mono-label journey-copy-meta">
              {step.period} · {step.location}
            </p>
            <h3 className="journey-copy-company">{step.company}</h3>
            <p className="journey-copy-role">{step.role}</p>
            <p className="journey-copy-summary">{step.summary}</p>
            <ul className="journey-highlights">
              {step.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <div className="journey-tags">
              {step.tags.map((t) => (
                <span key={t} className="journey-tag">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TimelineFallback() {
  return (
    <section className="section px-6 py-24 md:px-[4.5%]" id="journey">
      <div className="mb-16">
        <SectionHead />
      </div>
      <div className="journey-timeline">
        {journeySteps.map((step, index) => (
          <article
            key={`${step.company}-${step.role}`}
            className="journey-timeline-item"
          >
            <div className="journey-timeline-marker">
              <span className="journey-timeline-dot" />
              {index < journeySteps.length - 1 && (
                <span className="journey-timeline-line" />
              )}
            </div>
            <div className="journey-timeline-card">
              <div className="journey-timeline-top">
                <div>
                  <h3 className="journey-timeline-company">{step.company}</h3>
                  <p className="journey-timeline-role">{step.role}</p>
                </div>
                <div className="journey-timeline-meta">
                  <span className="journey-timeline-period">{step.period}</span>
                  <span className="journey-timeline-location">
                    {step.location}
                  </span>
                </div>
              </div>
              <p className="journey-timeline-summary">{step.summary}</p>
              <ul className="journey-highlights">
                {step.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <div className="journey-tags">
                {step.tags.map((t) => (
                  <span key={t} className="journey-tag">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function JourneySection() {
  const [simple, setSimple] = useState<boolean | null>(null);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 900px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSimple(narrow.matches || reduced.matches);
    update();
    narrow.addEventListener("change", update);
    reduced.addEventListener("change", update);
    return () => {
      narrow.removeEventListener("change", update);
      reduced.removeEventListener("change", update);
    };
  }, []);

  if (simple === null) return <section className="section" id="journey" />;
  if (simple) return <TimelineFallback />;

  return (
    <>
      <GatewaySection />
      <JourneyStage />
    </>
  );
}
