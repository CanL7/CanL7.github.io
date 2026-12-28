import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { ArrowUpRight } from "lucide-react";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

interface PhraseToken {
  text: string;
  accent?: boolean;
  hoverMeta?: {
    kicker: string;
    detail: string;
    href: string;
  };
}

const STATEMENT_TOKENS: PhraseToken[] = [
  { text: "计科在读，" },
  { text: "目前主攻 " },
  {
    text: "Java 后端",
    accent: true,
    hoverMeta: {
      kicker: "BACKEND · 正在进阶",
      detail: "SSM · Spring Boot · 微服务 · MySQL / Redis / Elasticsearch",
      href: "/notes",
    },
  },
  { text: "，" },
  { text: "也在跟着工作室" },
  { text: "折腾 " },
  {
    text: "AI Agent",
    accent: true,
    hoverMeta: {
      kicker: "STUDIO · LLM & AGENT",
      detail: "大模型应用探索 · Tool Calling · RAG 与后端业务结合",
      href: "#projects",
    },
  },
  { text: "，" },
  { text: "顺手往 " },
  {
    text: "全栈开发",
    accent: true,
    hoverMeta: {
      kicker: "FULL-STACK · 边学边做",
      detail: "Astro · React · Three.js · 把脑子里的想法做成顺手的页面",
      href: "/posts",
    },
  },
  { text: " 方向摸索——" },
  { text: "边学边做，" },
  { text: "在这里记下" },
  { text: "踩过的坑、" },
  { text: "写过的项目" },
  { text: "和日常想法。" },
];

interface TimelineFrame {
  num: string;
  date: string;
  tag: string;
  title: string;
  body: string;
  footer: string;
  href: string;
  accentCard?: boolean;
}

const TIMELINE_FRAMES: TimelineFrame[] = [
  {
    num: "01",
    date: "BACKEND",
    tag: "主线",
    title: "Java 与微服务学习",
    body: "从 JavaSE、并发与反射，一路啃到 SSM 全家桶、Spring Boot 和黑马商城微服务，慢慢补齐后端地基。",
    footer: "JAVA · SPRING · MICROSERVICES",
    href: "/notes",
  },
  {
    num: "02",
    date: "AI & AGENT",
    tag: "工作室",
    title: "大模型与 Agent 折腾",
    body: "跟着学校工作室做大模型与 Agent 项目，边补 AI 工程基础边探索它和 Java 后端怎么结合落地。",
    footer: "LLM · AGENT · STUDIO",
    href: "#projects",
    accentCard: true,
  },
  {
    num: "03",
    date: "DATA & SEARCH",
    tag: "存储检索",
    title: "MySQL · Redis · ES",
    body: "从建表写 SQL、用 Redis 做缓存，到现在正在啃的 Elasticsearch 分词与检索，一步步往实战走。",
    footer: "MYSQL · REDIS · ELASTICSEARCH",
    href: "/notes",
  },
  {
    num: "04",
    date: "FULL-STACK",
    tag: "延伸",
    title: "全栈与网页交互",
    body: "不想只写接口不看界面，顺手摸点 Astro、React、Three.js，把个人站和小工具做得干净顺眼。",
    footer: "TYPESCRIPT · REACT · THREE.JS",
    href: "/posts",
  },
  {
    num: "05",
    date: "ARCHIVE",
    tag: "归档",
    title: "文章、笔记与碎碎念",
    body: "零散的反思和踩坑记在文章页，系统整理的 15 篇课程笔记单独收在 /notes，方便随时回查。",
    footer: "POSTS · NOTES · MOMENTS",
    href: "/notes",
    accentCard: true,
  },
];

export function AboutStory() {
  const actIntroRef = useRef<HTMLElement | null>(null);
  const actFilmRef = useRef<HTMLElement | null>(null);

  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const accentLineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hTrackRef = useRef<HTMLDivElement | null>(null);
  const hProgressBarRef = useRef<HTMLDivElement | null>(null);
  const hCounterRef = useRef<HTMLSpanElement | null>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const cardNumRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const [hoveredKeyword, setHoveredKeyword] = useState<number | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    const getProgress = (el: HTMLElement | null) => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      if (span <= 0) return 0;
      return clamp(-rect.top / span, 0, 1);
    };

    let rafId = 0;

    const tick = (time: number) => {
      lenis.raf(time);
      const vw = window.innerWidth;

      // ---- SECTION 1: Word-by-Word Scrubbed Statement ----
      // At scroll=0, show first few words clearly (progress offset 0.2) so top of /about is immediately legible
      const rawP1 = getProgress(actIntroRef.current);
      const p1 = clamp(0.18 + rawP1 * 0.92, 0, 1);
      const totalWords = STATEMENT_TOKENS.length;
      for (let i = 0; i < totalWords; i++) {
        const el = wordRefs.current[i];
        if (!el) continue;
        const startAt = (i / totalWords) * 0.72;
        const endAt = startAt + 0.12;
        const wT = smoothstep(startAt, endAt, p1);
        el.style.opacity = lerp(0.18, 1, wT).toFixed(3);
        el.style.transform = `translate3d(0, ${lerp(5, 0, wT).toFixed(2)}px, 0)`;

        const lineEl = accentLineRefs.current[i];
        if (lineEl) {
          const lineT = smoothstep(0.28, 1, wT);
          lineEl.style.transform = `scaleX(${lineT.toFixed(3)})`;
        }
      }

      // ---- SECTION 2: Vertical-to-Horizontal 3D Parallax Filmstrip ----
      const p2 = getProgress(actFilmRef.current);
      if (hTrackRef.current) {
        const trackWidth = hTrackRef.current.scrollWidth;
        const maxShift = Math.max(0, trackWidth - vw + Math.min(vw * 0.24, 240));
        const tx = -p2 * maxShift;
        hTrackRef.current.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;

        if (hProgressBarRef.current) {
          hProgressBarRef.current.style.transform = `scaleX(${p2.toFixed(4)})`;
        }

        const centerX = vw * 0.5;
        let closestIdx = 0;
        let closestDist = Infinity;

        for (let i = 0; i < TIMELINE_FRAMES.length; i++) {
          const card = cardRefs.current[i];
          if (!card) continue;
          const r = card.getBoundingClientRect();
          const cardCenter = r.left + r.width * 0.5;
          const normDist = (cardCenter - centerX) / Math.max(vw * 0.55, 1);
          const absDist = Math.abs(normDist);

          if (absDist < closestDist) {
            closestDist = absDist;
            closestIdx = i;
          }

          const focus = clamp(1 - absDist * 0.14, 0.88, 1);
          const scale = lerp(0.945, 1.02, clamp(1 - absDist * 0.85, 0, 1));
          const rotY = clamp(normDist * -4.5, -6, 6);
          card.style.opacity = focus.toFixed(3);
          card.style.transform = `perspective(1200px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

          const numEl = cardNumRefs.current[i];
          if (numEl) {
            numEl.style.transform = `translate3d(${(normDist * -36).toFixed(1)}px, 0, 0)`;
          }
        }

        if (hCounterRef.current) {
          hCounterRef.current.textContent = `${String(closestIdx + 1).padStart(2, "0")} / ${String(
            TIMELINE_FRAMES.length
          ).padStart(2, "0")}`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const onScrollTop = () => lenis.scrollTo(0, { duration: 1.1 });
    window.addEventListener("canl:scroll-top", onScrollTop);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("canl:scroll-top", onScrollTop);
      lenis.destroy();
    };
  }, []);

  return (
    <div className="w-full">
      {/* =====================================================================
          01 — GROUNDED INTRO + INTERACTIVE HOVER UNDERLINE KEYWORDS (210vh)
         ===================================================================== */}
      <section
        ref={actIntroRef}
        className="relative h-[210vh] w-full bg-[#f7f7f5] dark:bg-[#12151e] transition-colors duration-300"
      >
        <div className="sticky top-16 h-[calc(100svh-4rem)] w-full flex items-center justify-center px-6 sm:px-10">
          <div className="max-w-3xl w-full mx-auto space-y-9">
            <div className="flex items-center justify-between pb-5 border-b border-black/[0.08] dark:border-white/[0.09] font-mono text-xs tracking-[0.16em] uppercase text-[#8a8a83] dark:text-neutral-500">
              <span>01 / ABOUT</span>
              <span className="inline-flex items-center gap-1.5 text-[#5c5c56] dark:text-neutral-400">
                <span className="w-1.5 h-1.5 rounded-full bg-[#d9480f]" />
                CQUT CS '25 · CHONGQING
              </span>
            </div>

            <p className="font-display text-2xl sm:text-4xl lg:text-[40px] font-medium leading-[1.54] tracking-[-0.025em] text-[#161614] dark:text-[#ecece9]">
              {STATEMENT_TOKENS.map((tok, i) => {
                const isHovered = hoveredKeyword === i;
                if (tok.accent && tok.hoverMeta) {
                  return (
                    <span
                      key={i}
                      ref={(el) => {
                        wordRefs.current[i] = el;
                      }}
                      style={{ opacity: 0.25, transform: "translate3d(0,4px,0)" }}
                      onMouseEnter={() => setHoveredKeyword(i)}
                      onMouseLeave={() => setHoveredKeyword(null)}
                      className="relative inline-block mx-0.5 will-change-transform group"
                    >
                      <a
                        href={tok.hoverMeta.href}
                        className={`relative z-10 inline-block px-1.5 -mx-1 rounded-lg font-semibold transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isHovered
                            ? "text-white bg-[#161614] dark:bg-[#d9480f] -translate-y-0.5 shadow-[0_10px_24px_-8px_rgba(217,72,15,0.45)]"
                            : "text-[#111110] dark:text-white"
                        }`}
                      >
                        {tok.text}
                      </a>

                      <span
                        ref={(el) => {
                          accentLineRefs.current[i] = el;
                        }}
                        style={{ transform: "scaleX(0)", transformOrigin: "left" }}
                        className={`pointer-events-none absolute left-0.5 right-0.5 bottom-0.5 h-[2.5px] rounded-full bg-[#d9480f] transition-opacity duration-200 ${
                          isHovered ? "opacity-0" : "opacity-100"
                        }`}
                      />

                      {/* Floating Detail Popover Card on Hover */}
                      <span
                        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%+14px)] z-30 w-64 sm:w-72 rounded-2xl bg-[#141416] dark:bg-[#1c1d23] text-[#f4f2ec] p-4 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)] ring-1 ring-white/14 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] text-left ${
                          isHovered
                            ? "opacity-100 translate-y-0 scale-100"
                            : "opacity-0 translate-y-2 scale-95"
                        }`}
                      >
                        <span className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] uppercase text-[#ff7a45] mb-1.5">
                          <span>{tok.hoverMeta.kicker}</span>
                          <span>↗</span>
                        </span>
                        <span className="block font-sans text-xs leading-relaxed text-white/80 font-normal tracking-normal">
                          {tok.hoverMeta.detail}
                        </span>
                      </span>
                    </span>
                  );
                }

                return (
                  <span
                    key={i}
                    ref={(el) => {
                      wordRefs.current[i] = el;
                    }}
                    style={{ opacity: 0.25, transform: "translate3d(0,4px,0)" }}
                    className="inline-block will-change-transform"
                  >
                    {tok.text}
                  </span>
                );
              })}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 text-xs font-mono text-[#6b6b66] dark:text-neutral-400">
              <span className="px-3 py-1 rounded-full bg-black/[0.045] dark:bg-white/[0.07]">
                Java · SSM · SpringBoot
              </span>
              <span className="px-3 py-1 rounded-full bg-black/[0.045] dark:bg-white/[0.07]">
                MySQL · Redis · ES
              </span>
              <span className="px-3 py-1 rounded-full bg-black/[0.045] dark:bg-white/[0.07]">
                AI Agent · Full-Stack
              </span>
              <span className="ml-auto hidden sm:inline text-[11px] tracking-[0.16em] uppercase opacity-50">
                SCROLL ↓
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          02 — VERTICAL-TO-HORIZONTAL TIMELINE FILMSTRIP (300vh)
         ===================================================================== */}
      <section
        ref={actFilmRef}
        className="relative h-[300vh] w-full bg-[#f7f7f5] dark:bg-[#12151e] border-t border-black/[0.06] dark:border-white/[0.07] transition-colors duration-300"
      >
        <div className="sticky top-16 h-[calc(100svh-4rem)] w-full overflow-hidden flex flex-col justify-between py-10 sm:py-14">
          <div className="w-full max-w-[1220px] mx-auto px-6 sm:px-10 flex items-baseline justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-xs tracking-[0.18em] uppercase text-[#8a8a83] dark:text-neutral-500">
                02 / STACK &amp; TRACKS
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#161614] dark:text-[#ecece9]">
                在学与在做的方向
              </h2>
            </div>
            <span
              ref={hCounterRef}
              className="font-mono text-xs tabular-nums text-[#8a8a83] dark:text-neutral-500"
            >
              01 / 05
            </span>
          </div>

          <div className="relative w-full flex items-center overflow-visible">
            <div
              ref={hTrackRef}
              className="flex items-center gap-6 sm:gap-8 pl-[8vw] sm:pl-[14vw] pr-[18vw] will-change-transform"
            >
              {TIMELINE_FRAMES.map((frame, i) => (
                <a
                  key={frame.num}
                  href={frame.href}
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  className={`group relative shrink-0 w-[82vw] sm:w-[410px] h-[350px] sm:h-[400px] rounded-[26px] p-7 sm:p-8 flex flex-col justify-between overflow-hidden transition-shadow duration-300 will-change-transform ${
                    frame.accentCard
                      ? "bg-[#141416] dark:bg-[#1a1b22] text-[#f2f1ec] ring-1 ring-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.55)]"
                      : "bg-white dark:bg-white/[0.04] text-[#161614] dark:text-[#ecece9] ring-1 ring-black/[0.07] dark:ring-white/[0.09] shadow-[0_20px_50px_-26px_rgba(0,0,0,0.12)]"
                  }`}
                >
                  <span
                    ref={(el) => {
                      cardNumRefs.current[i] = el;
                    }}
                    aria-hidden="true"
                    className={`pointer-events-none select-none absolute right-5 top-3 font-display text-[112px] font-semibold leading-none tracking-[-0.06em] will-change-transform ${
                      frame.accentCard ? "text-white/[0.06]" : "text-black/[0.045] dark:text-white/[0.05]"
                    }`}
                  >
                    {frame.num}
                  </span>

                  <div className="relative z-10 flex items-center justify-between font-mono text-xs">
                    <span className={frame.accentCard ? "text-white/55" : "text-[#8a8a83] dark:text-neutral-400"}>
                      {frame.date} · {frame.tag}
                    </span>
                    <ArrowUpRight
                      className={`size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                        frame.accentCard
                          ? "text-white/50 group-hover:text-white"
                          : "text-black/35 dark:text-white/40 group-hover:text-[#d9480f]"
                      }`}
                    />
                  </div>

                  <div className="relative z-10 space-y-3">
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                      {frame.title}
                    </h3>
                    <p
                      className={`text-sm sm:text-[15px] leading-relaxed ${
                        frame.accentCard ? "text-white/68" : "text-[#63635e] dark:text-neutral-400"
                      }`}
                    >
                      {frame.body}
                    </p>
                  </div>

                  <div
                    className={`relative z-10 pt-4 border-t font-mono text-[11px] tracking-wider uppercase ${
                      frame.accentCard
                        ? "border-white/10 text-white/45"
                        : "border-black/[0.06] dark:border-white/[0.08] text-[#8a8a83] dark:text-neutral-500"
                    }`}
                  >
                    {frame.footer}
                  </div>
                </a>
              ))}
            </div>
          </div>

          <div className="w-full max-w-[1220px] mx-auto px-6 sm:px-10">
            <div className="relative h-[2px] w-full bg-black/[0.08] dark:bg-white/[0.1] rounded-full overflow-hidden">
              <div
                ref={hProgressBarRef}
                style={{ transform: "scaleX(0)", transformOrigin: "left" }}
                className="absolute inset-0 bg-[#161614] dark:bg-[#d9480f]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          03 — PROJECTS, LINKS & FRIENDS (Light + Dark Adaptive)
         ===================================================================== */}
      <section
        id="projects"
        className="max-w-[1120px] mx-auto px-6 sm:px-10 pt-20 pb-12 space-y-14 border-t border-black/[0.07] dark:border-white/[0.08]"
      >
        <div className="space-y-5">
          <div className="font-mono text-xs tracking-[0.18em] uppercase text-[#8a8a83] dark:text-neutral-500">
            03 / PROJECTS &amp; PRACTICE
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-[26px] bg-white dark:bg-white/[0.04] ring-1 ring-black/[0.07] dark:ring-white/[0.09] p-7 sm:p-8 space-y-3 shadow-[0_14px_36px_-22px_rgba(0,0,0,0.12)]">
              <div className="flex items-center justify-between font-mono text-xs text-[#8a8a83] dark:text-neutral-500">
                <span>01 / MICROSERVICES</span>
                <span>IN PROGRESS</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#161614] dark:text-white">
                微服务电商实践
              </h2>
              <p className="text-sm text-[#63635e] dark:text-neutral-400 leading-relaxed">
                围绕 Spring Cloud、MySQL、Redis 与 Elasticsearch 梳理服务拆分、缓存策略与全文检索实战。
              </p>
            </div>

            <div className="rounded-[26px] bg-white dark:bg-white/[0.04] ring-1 ring-black/[0.07] dark:ring-white/[0.09] p-7 sm:p-8 space-y-3 shadow-[0_14px_36px_-22px_rgba(0,0,0,0.12)]">
              <div className="flex items-center justify-between font-mono text-xs text-[#8a8a83] dark:text-neutral-500">
                <span>02 / STUDIO</span>
                <span className="text-[#d9480f]">AI AGENT</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#161614] dark:text-white">
                工作室大模型 / Agent 项目
              </h2>
              <p className="text-sm text-[#63635e] dark:text-neutral-400 leading-relaxed">
                在学校工作室参与大模型与 Agent 应用开发，探索 AI 能力与 Java 后端工程的结合落地。
              </p>
            </div>
          </div>
        </div>

        {/* Links & Friends */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-black/[0.07] dark:border-white/[0.08]">
          <div className="space-y-4">
            <div className="font-mono text-xs tracking-[0.18em] uppercase text-[#8a8a83] dark:text-neutral-500">
              LINKS
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-mono">
              <a
                href="https://github.com/CanL7"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.16] text-[#161614] dark:text-white/85 transition"
              >
                GitHub · CanL7 ↗
              </a>
              <a
                href="https://space.bilibili.com/506886354"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.16] text-[#161614] dark:text-white/85 transition"
              >
                Bilibili ↗
              </a>
            </div>
          </div>

          <div className="space-y-4">
            <div className="font-mono text-xs tracking-[0.18em] uppercase text-[#8a8a83] dark:text-neutral-500">
              FRIENDS
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href="https://www.claran-blog.work/"
                target="_blank"
                rel="noreferrer"
                className="group rounded-2xl bg-white dark:bg-white/[0.05] hover:shadow-md ring-1 ring-black/[0.07] dark:ring-white/[0.09] p-4 space-y-1 transition"
              >
                <div className="flex items-center justify-between text-sm font-medium text-[#161614] dark:text-white">
                  <span>Claran</span>
                  <span className="font-mono text-xs text-[#8a8a83] group-hover:text-[#d9480f] transition">
                    ↗
                  </span>
                </div>
                <p className="text-xs text-[#6b6b66] dark:text-neutral-400 leading-relaxed">
                  即使愚蠢如我，明天也会到来
                </p>
              </a>

              <a
                href="https://heavensdoor1.top/"
                target="_blank"
                rel="noreferrer"
                className="group rounded-2xl bg-white dark:bg-white/[0.05] hover:shadow-md ring-1 ring-black/[0.07] dark:ring-white/[0.09] p-4 space-y-1 transition"
              >
                <div className="flex items-center justify-between text-sm font-medium text-[#161614] dark:text-white">
                  <span>黑蚊子的门</span>
                  <span className="font-mono text-xs text-[#8a8a83] group-hover:text-[#d9480f] transition">
                    ↗
                  </span>
                </div>
                <p className="text-xs text-[#6b6b66] dark:text-neutral-400 leading-relaxed">
                  Heaven’s Door · 真不是蚊子 QAQ
                </p>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AboutStory;
