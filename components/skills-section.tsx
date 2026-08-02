"use client";

import { useEffect, useRef, useState } from "react";

type Category =
  | "Languages"
  | "Frontend"
  | "Backend & Data"
  | "AI & Agents"
  | "DevOps & Cloud";

type Skill = {
  name: string;
  symbol: string;
  category: Category;
};

const CATEGORIES: Category[] = [
  "Languages",
  "Frontend",
  "Backend & Data",
  "AI & Agents",
  "DevOps & Cloud",
];

const skills: Skill[] = [
  { name: "TypeScript", symbol: "Ts", category: "Languages" },
  { name: "Python", symbol: "Py", category: "Languages" },
  { name: "Golang", symbol: "Go", category: "Languages" },
  { name: "React", symbol: "Re", category: "Frontend" },
  { name: "Next.js", symbol: "Nx", category: "Frontend" },
  { name: "Node.js", symbol: "Nd", category: "Backend & Data" },
  { name: "MongoDB", symbol: "Mg", category: "Backend & Data" },
  { name: "PostgreSQL", symbol: "Pg", category: "Backend & Data" },
  { name: "Kafka", symbol: "Kf", category: "Backend & Data" },
  { name: "Gen & Agentic AI", symbol: "Ai", category: "AI & Agents" },
  { name: "Docker", symbol: "Dk", category: "DevOps & Cloud" },
  { name: "Kubernetes", symbol: "K8", category: "DevOps & Cloud" },
  { name: "Jenkins", symbol: "Jk", category: "DevOps & Cloud" },
  { name: "Terraform", symbol: "Tf", category: "DevOps & Cloud" },
  { name: "AWS", symbol: "Aw", category: "DevOps & Cloud" },
  { name: "Azure", symbol: "Az", category: "DevOps & Cloud" },
];

export default function SkillsSection() {
  const gridRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  // hovered is transient; pinned persists after a click until toggled off
  const [hovered, setHovered] = useState<Category | null>(null);
  const [pinned, setPinned] = useState<Category | null>(null);
  const activeCategory = hovered ?? pinned;

  const handleCategoryClick = (category: Category) => {
    const next = pinned === category ? null : category;
    setPinned(next);
    if (next) {
      gridRef.current
        ?.querySelector(`[data-category="${category}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      className="section stack-blueprint-bg relative flex flex-col justify-center px-6 py-24 md:px-[4.5%]"
      id="stack"
    >
      <div className="mb-14">
        <div className="journey-section-head">
          <span className="journey-section-index">03</span>
          <div>
            <h2 className="journey-section-title">What I build with.</h2>
            <p className="journey-section-intro">
              Arranged like a periodic table — the languages, frameworks and
              infrastructure I take ideas to production with. Hover a group to
              isolate it.
            </p>
          </div>
        </div>
      </div>

      {/* Category legend */}
      <div className="mb-10 flex flex-wrap gap-x-7 gap-y-3">
        {CATEGORIES.map((category) => {
          const count = skills.filter((s) => s.category === category).length;
          const isActive = activeCategory === category || pinned === category;
          return (
            <button
              key={category}
              type="button"
              className={`journey-mono-label cursor-pointer border-b pb-1 transition-colors ${
                isActive
                  ? "border-white text-white"
                  : "border-transparent text-muted-foreground hover:text-white"
              }`}
              onMouseEnter={() => setHovered(category)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => handleCategoryClick(category)}
            >
              {category}{" "}
              <span className="text-[10px] opacity-60">
                /{String(count).padStart(2, "0")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Element grid */}
      <div
        ref={gridRef}
        className={`stack-grid grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 ${
          revealed ? "is-revealed" : ""
        }`}
      >
        {skills.map((skill, index) => {
          const dimmed =
            activeCategory !== null && skill.category !== activeCategory;
          return (
            <div
              key={skill.name}
              className="stack-tile-reveal"
              data-category={skill.category}
              style={{ transitionDelay: `${index * 45}ms` }}
            >
            <div
              className={`stack-tile group flex aspect-[5/4] flex-col justify-between rounded-lg p-4 sm:aspect-[6/5] md:p-5 ${
                dimmed ? "is-dimmed" : ""
              }`}
              onMouseEnter={() => setHovered(skill.category)}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="flex items-start justify-between">
                <span className="stack-tile-num journey-mono-label !text-[11px] text-muted-foreground transition-colors">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-white/25 transition-colors group-hover:bg-black/40" />
              </div>

              <span className="stack-symbol text-5xl md:text-6xl">
                {skill.symbol}
              </span>

              <div>
                <p className="stack-tile-name text-sm font-semibold text-foreground transition-colors">
                  {skill.name}
                </p>
                <p className="stack-tile-cat journey-mono-label mt-1 !text-[9.5px] text-muted-foreground transition-colors">
                  {skill.category}
                </p>
              </div>
            </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
