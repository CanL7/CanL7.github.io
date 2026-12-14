import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { GlassTabs, type GlassTabOption } from "@/components/liquid-glass";

type NavKey = "index" | "posts" | "notes" | "moments" | "about";
type ViewMode = "stage" | "list";

const NAV_OPTIONS: readonly GlassTabOption<NavKey>[] = [
  { value: "index", label: "Index" },
  { value: "posts", label: "Writing" },
  { value: "notes", label: "Notes" },
  { value: "moments", label: "Moments" },
  { value: "about", label: "Profile" },
];

interface Chapter {
  num: string;
  tag: string;
  year: string;
  title: string;
  titleEn: string;
  lead: string;
  meta: string[];
  href: string;
  cta: string;
}

const CHAPTERS: Chapter[] = [
  {
    num: "01",
    tag: "WRITING",
    year: "2026",
    title: "最近的一些反思",
    titleEn: "RECENT REFLECTIONS",
    lead: "以前以为那些很遥远，直到看到他们的答辩以及写出来的作品。",
    meta: ["随笔", "手敲原创", "2026.03.15"],
    href: "/posts/review-nowadays",
    cta: "READ ESSAY",
  },
  {
    num: "02",
    tag: "NOTES VAULT",
    year: "15 DOCS",
    title: "后端知识库",
    titleEn: "TECHNICAL ARCHIVE",
    lead: "Java 核心、MySQL、Redis、Servlet 与 SSM 全家桶，从首页彻底抽离的静默检索区。",
    meta: ["JavaWeb & SSM", "MySQL · Redis", "JavaSE"],
    href: "/notes",
    cta: "OPEN /NOTES",
  },
  {
    num: "03",
    tag: "MOMENTS",
    year: "05 LOGS",
    title: "实时切片",
    titleEn: "DAILY FRAGMENTS",
    lead: "“学着其实并不累，希望自己不要放弃呀！多往图书馆去，寝室学不了！”",
    meta: ["Markdown", "2026.03 — 05", "CQUT"],
    href: "/moments",
    cta: "VIEW MOMENTS",
  },
  {
    num: "04",
    tag: "PROFILE",
    year: "CQUT '25",
    title: "关于 CanL",
    titleEn: "JAVA & AGENT",
    lead: "计科在读，主攻 Java 后端与微服务（Elasticsearch），也在工作室折腾大模型 Agent。",
    meta: ["Java Backend", "Microservices", "AI Agent"],
    href: "/about",
    cta: "OPEN PROFILE",
  },
];

const RULER_TICKS = 37;

export function StageHome() {
  const [nav, setNav] = useState<NavKey>("index");
  const [mode, setMode] = useState<ViewMode>("stage");
  const [activeIdx, setActiveIdx] = useState(0);
  const [clock, setClock] = useState("");
  const wheelLock = useRef(0);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const draggingRuler = useRef(false);

  useEffect(() => {
    const tick = () => {
      setClock(
        new Date().toLocaleTimeString("en-GB", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const stepChapter = useCallback((delta: number) => {
    setActiveIdx((prev) => (prev + delta + CHAPTERS.length) % CHAPTERS.length);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        stepChapter(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        stepChapter(-1);
      }
    };

    const onWheel = (e: WheelEvent) => {
      const now = Date.now();
      if (now - wheelLock.current < 420) return;
      const dominant = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dominant) < 24) return;
      wheelLock.current = now;
      stepChapter(dominant > 0 ? 1 : -1);
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [stepChapter]);

  const scrubFromClientX = (clientX: number) => {
    const el = rulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
    const idx = Math.floor(ratio * CHAPTERS.length);
    setActiveIdx(idx);
  };

  const handleNav = (next: NavKey) => {
    setNav(next);
    if (next === "index") return;
    const map: Record<Exclude<NavKey, "index">, string> = {
      posts: "/posts",
      notes: "/notes",
      moments: "/moments",
      about: "/about",
    };
    setTimeout(() => {
      window.location.href = map[next];
    }, 240);
  };

  const current = CHAPTERS[activeIdx];

  return (
    <div className="dark relative h-[100svh] w-full overflow-hidden bg-[#0b0b0b] text-[#f2f1ec] select-none flex flex-col justify-between">
      {/* Subtle architectural crosshair grid lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/[0.055]" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/[0.045]" />
      </div>

      {/* TOP HUD */}
      <header className="relative z-30 w-full px-6 sm:px-10 pt-6 flex items-center justify-between gap-4">
        <a
          href="/"
          className="font-mono text-xs sm:text-[13px] tracking-[0.22em] uppercase font-semibold text-[#f2f1ec] hover:text-[#c8d3be] transition"
        >
          CANL
        </a>

        {/* Center: Clean Liquid Glass Segmented Nav */}
        <div className="hidden md:block">
          <GlassTabs
            aria-label="Primary Navigation"
            size="sm"
            value={nav}
            onValueChange={handleNav}
            options={NAV_OPTIONS}
            className="bg-white/[0.06] ring-1 ring-white/[0.11] backdrop-blur-xl"
            highlightClassName="bg-white/18"
          />
        </div>

        {/* Right: Signature Awwwards STAGE || LIST mode switch */}
        <div className="flex items-center gap-4 text-[11px] font-mono tracking-[0.16em] uppercase">
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("stage")}
              className={`cursor-pointer transition ${
                mode === "stage" ? "text-[#c8d3be]" : "text-white/40 hover:text-white/75"
              }`}
            >
              STAGE
            </button>
            <span className="text-white/20">||</span>
            <button
              type="button"
              onClick={() => setMode("list")}
              className={`cursor-pointer transition ${
                mode === "list" ? "text-[#c8d3be]" : "text-white/40 hover:text-white/75"
              }`}
            >
              LIST
            </button>
          </div>

          <a
            href="/craft"
            className="hidden sm:inline-block pl-3 border-l border-white/15 text-white/45 hover:text-white transition"
          >
            CRAFT
          </a>
        </div>
      </header>

      {/* CENTER VIEWPORT: STAGE MODE vs LIST FILMSTRIP MODE */}
      <main className="relative z-20 flex-1 w-full flex items-center justify-center px-6 sm:px-10 overflow-hidden">
        {mode === "stage" ? (
          /* STAGE MODE: Monumental single-piece editorial presentation */
          <div
            key={current.num}
            className="w-full max-w-[1220px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end py-6 animate-[stageIn_0.38s_cubic-bezier(0.22,1,0.36,1)]"
          >
            {/* Left / Center Monumental Title */}
            <div className="lg:col-span-8 space-y-5">
              <div className="flex items-center gap-3 font-mono text-xs tracking-[0.2em] uppercase text-[#c8d3be]">
                <span>{current.num}</span>
                <span className="w-8 h-px bg-[#c8d3be]/45" />
                <span>{current.tag}</span>
                <span className="text-white/30">/</span>
                <span className="text-white/55">{current.year}</span>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-5xl sm:text-7xl lg:text-[88px] font-semibold leading-[1.0] tracking-[-0.04em] text-[#f2f1ec]">
                  {current.title}
                </h1>
                <div className="font-mono text-xs sm:text-sm tracking-[0.26em] uppercase text-white/30 pl-0.5">
                  {current.titleEn}
                </div>
              </div>
            </div>

            {/* Right Quiet Editorial Column */}
            <div className="lg:col-span-4 space-y-6 lg:pb-2">
              <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                {current.lead}
              </p>

              <div className="flex flex-wrap gap-2">
                {current.meta.map((m) => (
                  <span
                    key={m}
                    className="px-2.5 py-1 text-[11px] font-mono text-white/60 border border-white/12 rounded-full"
                  >
                    {m}
                  </span>
                ))}
              </div>

              <div className="pt-2">
                <a
                  href={current.href}
                  className="group inline-flex items-center gap-2.5 font-mono text-xs tracking-[0.18em] uppercase text-[#c8d3be] hover:text-white transition"
                >
                  <span className="border-b border-[#c8d3be]/45 pb-1 group-hover:border-white transition">
                    {current.cta}
                  </span>
                  <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>
            </div>
          </div>
        ) : (
          /* LIST MODE: Horizontal architectural filmstrip bisected by center hairline */
          <div className="w-full max-w-[1320px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 py-4 animate-[stageIn_0.3s_ease-out]">
            {CHAPTERS.map((ch, idx) => {
              const selected = idx === activeIdx;
              return (
                <a
                  key={ch.num}
                  href={ch.href}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={`group relative h-[320px] sm:h-[380px] p-6 flex flex-col justify-between border transition-all duration-300 ${
                    selected
                      ? "bg-[#141514] border-[#c8d3be]/45 -translate-y-1"
                      : "bg-[#0f0f0f] border-white/[0.08] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.16em] uppercase">
                    <span className={selected ? "text-[#c8d3be]" : "text-white/40"}>
                      {ch.num} / {ch.tag}
                    </span>
                    <ArrowUpRight
                      className={`size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                        selected ? "text-[#c8d3be]" : "text-white/30"
                      }`}
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="font-mono text-[11px] tracking-[0.2em] uppercase text-white/30">
                      {ch.year}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#f2f1ec]">
                      {ch.title}
                    </h2>
                    <p className="text-xs text-white/55 leading-relaxed line-clamp-3">
                      {ch.lead}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/[0.07] flex items-center justify-between font-mono text-[11px] text-white/45">
                    <span>{ch.meta[0]}</span>
                    <span className="group-hover:text-[#c8d3be] transition">{ch.cta}</span>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </main>

      {/* BOTTOM HUD: Live City Timestamp + Interactive Ruler Scrubber + Counter */}
      <footer className="relative z-30 w-full px-6 sm:px-10 pb-6 pt-4 grid grid-cols-3 items-end gap-4 font-mono text-[11px] tracking-[0.14em] uppercase">
        <div className="text-white/45 truncate">
          CHONGQING, CN<span className="text-white/25">_</span>
          <span className="text-white/75 tabular-nums">{clock || "18:00:00"}</span>
        </div>

        {/* Center Interactive Ruler Scrubber (herasymenkox.com inspired) */}
        <div className="flex flex-col items-center gap-2">
          <div
            ref={rulerRef}
            role="slider"
            aria-label="Chapter Scrubber"
            aria-valuemin={1}
            aria-valuemax={CHAPTERS.length}
            aria-valuenow={activeIdx + 1}
            tabIndex={0}
            onPointerDown={(e) => {
              draggingRuler.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRuler.current) return;
              scrubFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRuler.current = false;
            }}
            className="w-full max-w-[260px] h-7 flex items-end justify-between cursor-ew-resize py-1"
          >
            {Array.from({ length: RULER_TICKS }).map((_, i) => {
              const chapterTick = Math.round((activeIdx / (CHAPTERS.length - 1)) * (RULER_TICKS - 1));
              const dist = Math.abs(i - chapterTick);
              const isMajor = i % 12 === 0;
              const isCurrent = dist === 0;
              const height = isCurrent ? 20 : dist === 1 ? 14 : isMajor ? 12 : 6;
              return (
                <span
                  key={i}
                  style={{ height: `${height}px` }}
                  className={`w-px transition-all duration-200 ${
                    isCurrent
                      ? "bg-[#c8d3be] w-[2px]"
                      : dist <= 2
                        ? "bg-white/55"
                        : isMajor
                          ? "bg-white/30"
                          : "bg-white/14"
                  }`}
                />
              );
            })}
          </div>
          <div className="flex items-center gap-4 text-[10px]">
            {CHAPTERS.map((ch, idx) => (
              <button
                key={ch.num}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`cursor-pointer tabular-nums transition ${
                  idx === activeIdx ? "text-[#c8d3be]" : "text-white/30 hover:text-white/70"
                }`}
              >
                {ch.num}
              </button>
            ))}
          </div>
        </div>

        <div className="text-right text-white/45 tabular-nums">
          <span className="text-[#c8d3be]">{current.num}</span>
          <span className="text-white/25"> / </span>
          <span>0{CHAPTERS.length}</span>
        </div>
      </footer>

      <style>{`
        @keyframes stageIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

export default StageHome;
