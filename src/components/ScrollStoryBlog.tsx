import { useEffect, useMemo, useRef, useState } from "react";
import Lenis from "lenis";
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Github,
  Moon,
  Sun,
} from "lucide-react";
import { GlassTabs, type GlassTabOption } from "@/components/liquid-glass";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Clean minimal Bilibili icon
function BilibiliIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M8 3.5 10.5 6M16 3.5 13.5 6" />
      <rect x="3.5" y="6" width="17" height="13.5" rx="3.5" />
      <path d="M9 11.5v2.5M15 11.5v2.5" />
    </svg>
  );
}

// ---------------- Data ----------------
const NOISE_TOKENS = [
  "SpringBoot",
  "Elasticsearch",
  "Redis",
  "MySQL",
  "AI Agent",
  "JVM",
  "token_prob",
  "@RestController",
  "MyBatis",
  "SELECT *",
  "ThreadPool",
  "softmax()",
  "HTTP/1.1",
  "Embedding",
  "BeanFactory",
  "Servlet",
  "synchronized",
  "Prompt",
  "JSON.parse",
  "Microservices",
  "Docker",
  "Nginx",
  "RAG",
  "B+Tree",
  "IOC",
  "AOP",
  "Kafka",
  "VectorDB",
  "FunctionCall",
  "MCP",
  "Netty",
  "Transaction",
  "GC Roots",
  "0x7F3A",
  "IndexScan",
  "Context",
];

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
      href: "/about",
    },
  },
  { text: "，" },
  { text: "顺手往 " },
  {
    text: "全栈开发",
    accent: true,
    hoverMeta: {
      kicker: "FULL-STACK · 边学边做",
      detail: "Astro · React · TypeScript · 把脑子里的想法做成顺手的页面",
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
  darkCard?: boolean;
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
    href: "/about",
    darkCard: true,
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
    body: "不想只写接口不看界面，顺手摸点 Astro、React、TypeScript，把个人站和小工具做得干净顺眼。",
    footer: "TYPESCRIPT · REACT · ASTRO",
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
    darkCard: true,
  },
];

type CraftTab = "all" | "writing" | "notes" | "moments";

const CRAFT_TABS: readonly GlassTabOption<CraftTab>[] = [
  { value: "all", label: "全部" },
  { value: "writing", label: "文章" },
  { value: "notes", label: "笔记" },
  { value: "moments", label: "碎碎念" },
];

interface IndexEntry {
  id: string;
  num: string;
  kind: Exclude<CraftTab, "all">;
  kindLabel: string;
  title: string;
  subtitle: string;
  date: string;
  href: string;
}

const INDEX_ENTRIES: IndexEntry[] = [
  {
    id: "w-01",
    num: "01",
    kind: "writing",
    kindLabel: "文章",
    title: "最近的一些反思",
    subtitle: "个人随笔 · 阶段复盘",
    date: "2026.03",
    href: "/posts/review-nowadays",
  },
  {
    id: "n-01",
    num: "02",
    kind: "notes",
    kindLabel: "笔记",
    title: "JavaWeb 与 SSM 体系整理（5 篇）",
    subtitle: "Spring / SpringMVC / MyBatis / SpringBoot / Servlet",
    date: "2026.04",
    href: "/notes",
  },
  {
    id: "n-02",
    num: "03",
    kind: "notes",
    kindLabel: "笔记",
    title: "数据库与缓存（MySQL · Redis）",
    subtitle: "SQL 基础、索引与键值数据结构备忘",
    date: "2026.03",
    href: "/notes",
  },
  {
    id: "n-03",
    num: "04",
    kind: "notes",
    kindLabel: "笔记",
    title: "Java 核心基础（并发 · 反射 · 动态代理）",
    subtitle: "含 JavaSE Day1–6 基础笔记",
    date: "2026.03",
    href: "/notes",
  },
  {
    id: "m-01",
    num: "05",
    kind: "moments",
    kindLabel: "碎碎念",
    title: "碎碎念时间流（5 条）",
    subtitle: "日常与学习切片",
    date: "2026.05",
    href: "/moments",
  },
];

// (Global persistent MagnificationDock + fullscreen transitions live in DockPortal.tsx)

// ---------------- Act 1 Calm Breathing Bubble-Font Field ----------------
function FocusNoiseCanvas({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    const pointer = { x: -9999, y: -9999 };

    const bubbles = Array.from({ length: 40 }, (_, i) => {
      const angle = (i / 40) * Math.PI * 2 + (i % 3) * 0.19;
      const baseRadius = 0.1 + ((i * 37) % 100) / 250;
      return {
        text: NOISE_TOKENS[i % NOISE_TOKENS.length],
        angle,
        baseRadius,
        speed: 0.42 + ((i * 19) % 10) * 0.08,
        driftPhase: i * 1.13,
        fontSize: 15 + (i % 4) * 2.2,
        alpha: 0.15 + (i % 5) * 0.055,
        ox: 0,
        oy: 0,
      };
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);

    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) * 0.00055;
      const p = progressRef.current;

      ctx.clearRect(0, 0, w, h);

      const scatter = smoothstep(0.02, 0.4, p);
      const fade = 1 - smoothstep(0.18, 0.42, p);

      if (fade > 0.005) {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const diag = Math.hypot(w, h) * 0.55;

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        for (const b of bubbles) {
          const r = diag * (b.baseRadius + scatter * 0.85 * b.speed);
          const homeX =
            cx + Math.cos(b.angle + t * 0.1) * r + Math.sin(t + b.driftPhase) * 14;
          const homeY =
            cy + Math.sin(b.angle + t * 0.1) * r * 0.72 + Math.cos(t * 0.9 + b.driftPhase) * 10;

          const dx = homeX + b.ox - pointer.x;
          const dy = homeY + b.oy - pointer.y;
          const dist = Math.hypot(dx, dy);
          let targetOx = 0;
          let targetOy = 0;
          if (dist < 140 && dist > 0.1) {
            const push = ((140 - dist) / 140) * 32;
            targetOx = (dx / dist) * push;
            targetOy = (dy / dist) * push;
          }
          b.ox += (targetOx - b.ox) * 0.1;
          b.oy += (targetOy - b.oy) * 0.1;

          const x = homeX + b.ox;
          const y = homeY + b.oy;

          ctx.font = `600 ${b.fontSize}px "Fredoka", "PingFang SC", "Microsoft YaHei", ui-rounded, sans-serif`;
          ctx.fillStyle = `rgba(244, 242, 236, ${(b.alpha * fade).toFixed(3)})`;
          ctx.fillText(b.text, x, y);
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [progressRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full"
    />
  );
}

// ---------------- Main 4-Act Scroll Experience ----------------
export function ScrollStoryBlog() {
  const lenisRef = useRef<Lenis | null>(null);

  const act1Ref = useRef<HTMLElement | null>(null);
  const act2Ref = useRef<HTMLElement | null>(null);
  const act3Ref = useRef<HTMLElement | null>(null);
  const act4Ref = useRef<HTMLElement | null>(null);

  const act1ProgressRef = useRef(0);
  const focusTitleRef = useRef<HTMLHeadingElement | null>(null);
  const focusSubRef = useRef<HTMLParagraphElement | null>(null);
  const focusLinksRef = useRef<HTMLDivElement | null>(null);
  const focusHintRef = useRef<HTMLDivElement | null>(null);
  const apertureRingRef = useRef<HTMLDivElement | null>(null);
  const viewfinderRef = useRef<HTMLDivElement | null>(null);
  const verticalNoteRef = useRef<HTMLDivElement | null>(null);
  const act1GlowRef = useRef<HTMLDivElement | null>(null);
  const act1StageRef = useRef<HTMLDivElement | null>(null);
  const irisWashRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const accentLineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hTrackRef = useRef<HTMLDivElement | null>(null);
  const hProgressBarRef = useRef<HTMLDivElement | null>(null);
  const hCounterRef = useRef<HTMLSpanElement | null>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const cardNumRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const railFillRef = useRef<HTMLDivElement | null>(null);

  const [activeAct, setActiveAct] = useState(1);
  const [darkBlog, setDarkBlog] = useState(() =>
    typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : false
  );
  const [tab, setTab] = useState<CraftTab>("all");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredKeyword, setHoveredKeyword] = useState<number | null>(null);
  const [pillStyle, setPillStyle] = useState<{ top: number; height: number; opacity: number }>({
    top: 0,
    height: 0,
    opacity: 0,
  });
  const [copied, setCopied] = useState(false);
  const [timeStr, setTimeStr] = useState("");
  const rowRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const tick = () => {
      setTimeStr(
        new Date().toLocaleTimeString("zh-CN", {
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

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    let glideRafId = 0;
    let lastAct = 1;
    let lastShowDock = false;
    let snapping = false;
    let touchStartY = 0;

    const glideToFocus = () => {
      const el = act1Ref.current;
      if (!el || snapping) return;
      const span = Math.max(0, el.offsetHeight - window.innerHeight);
      const startY = window.scrollY;
      const targetY = span * 0.52;
      if (startY >= targetY - 10) return;

      snapping = true;
      lenis.stop();
      const duration = 1050;
      const startTime = performance.now();

      const step = (now: number) => {
        const t = clamp((now - startTime) / duration, 0, 1);
        // Velvety ease-out quartic curve so every frame of blur->focus plays smoothly
        const eased = 1 - Math.pow(1 - t, 4);
        const y = lerp(startY, targetY, eased);
        window.scrollTo(0, y);

        if (t < 1) {
          glideRafId = requestAnimationFrame(step);
        } else {
          snapping = false;
          lenis.start();
          lenis.scrollTo(targetY, { immediate: true });
        }
      };

      glideRafId = requestAnimationFrame(step);
    };

    const onWheelSnap = (e: WheelEvent) => {
      if (snapping) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (window.scrollY < 45 && e.deltaY > 4) {
        e.preventDefault();
        e.stopImmediatePropagation();
        glideToFocus();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (snapping || window.scrollY >= 45) return;
      const dy = touchStartY - (e.touches[0]?.clientY ?? touchStartY);
      if (dy > 18) {
        glideToFocus();
      }
    };

    window.addEventListener("wheel", onWheelSnap, { passive: false, capture: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    const onFocusCueEvent = () => glideToFocus();
    window.addEventListener("canl:glide-focus", onFocusCueEvent);

    const getProgress = (el: HTMLElement | null) => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      if (span <= 0) return 0;
      return clamp(-rect.top / span, 0, 1);
    };

    const tick = (time: number) => {
      lenis.raf(time);

      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const docHeight = document.documentElement.scrollHeight - vh;
      const totalP = docHeight > 0 ? clamp(window.scrollY / docHeight, 0, 1) : 0;

      if (railFillRef.current) {
        railFillRef.current.style.transform = `scaleY(${totalP.toFixed(4)})`;
      }

      // ---- ACT 1: Optical Focus (0->0.44 Focus -> 0.44..0.62 Hold -> 0.62..0.99 Clean GPU White Circle Iris) ----
      const p1 = getProgress(act1Ref.current);
      act1ProgressRef.current = p1;

      const focusT = smoothstep(0.02, 0.38, p1);
      const exitT = smoothstep(0.62, 0.88, p1);

      if (focusTitleRef.current) {
        const blurPx = focusT >= 0.999 ? 0 : lerp(16, 0, focusT);
        const tracking = lerp(0.2, 0.01, focusT);
        const scale = lerp(1.08, 1.0, focusT) - exitT * 0.04;
        const op = lerp(0.3, 1, focusT) * (1 - exitT);
        focusTitleRef.current.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : "none";
        focusTitleRef.current.style.letterSpacing = `${tracking.toFixed(3)}em`;
        focusTitleRef.current.style.transform = `scale(${scale.toFixed(4)}) translate3d(0, ${(
          -exitT * 22
        ).toFixed(1)}px, 0)`;
        focusTitleRef.current.style.opacity = op.toFixed(3);
      }

      if (focusSubRef.current) {
        const subIn = smoothstep(0.22, 0.42, p1);
        const subOp = subIn * (1 - exitT);
        const subBlur = subIn >= 0.999 ? 0 : lerp(10, 0, subIn);
        focusSubRef.current.style.opacity = subOp.toFixed(3);
        focusSubRef.current.style.filter = subBlur > 0.05 ? `blur(${subBlur.toFixed(2)}px)` : "none";
        focusSubRef.current.style.transform = `translate3d(0, ${(lerp(14, 0, subIn) - exitT * 16).toFixed(1)}px, 0)`;
      }

      if (focusLinksRef.current) {
        const linksIn = smoothstep(0.3, 0.46, p1);
        const linksOp = linksIn * (1 - exitT);
        focusLinksRef.current.style.opacity = linksOp.toFixed(3);
        focusLinksRef.current.style.transform = `translate3d(0, ${(lerp(14, 0, linksIn) - exitT * 14).toFixed(1)}px, 0)`;
        focusLinksRef.current.style.pointerEvents = linksOp > 0.35 ? "auto" : "none";
      }

      if (focusHintRef.current) {
        const hintOp = 1 - smoothstep(0.01, 0.12, p1);
        focusHintRef.current.style.opacity = hintOp.toFixed(3);
      }

      if (apertureRingRef.current) {
        const ringScale = lerp(1.42, 0.98, focusT) + exitT * 1.4;
        const ringOp = lerp(0.14, 0.28, focusT) * (1 - smoothstep(0.64, 0.84, p1));
        apertureRingRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${ringScale.toFixed(4)})`;
        apertureRingRef.current.style.opacity = ringOp.toFixed(3);
      }

      if (viewfinderRef.current) {
        const vfScale = lerp(1.18, 1.0, focusT) + exitT * 0.1;
        const vfOp = lerp(0.2, 0.65, focusT) * (1 - exitT);
        viewfinderRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${vfScale.toFixed(4)})`;
        viewfinderRef.current.style.opacity = vfOp.toFixed(3);
      }

      if (verticalNoteRef.current) {
        const vIn = smoothstep(0.28, 0.44, p1);
        verticalNoteRef.current.style.opacity = (vIn * 0.55 * (1 - exitT)).toFixed(3);
        verticalNoteRef.current.style.transform = `translate3d(0, ${lerp(12, 0, vIn).toFixed(1)}px, 0)`;
      }

      if (irisWashRef.current) {
        // Pure GPU white circle iris expansion (smooth progressive curve, zero clip-path repaint)
        const wash = smoothstep(0.62, 0.99, p1);
        const curved = Math.pow(wash, 1.85);
        const s = 0.001 + curved * 1.08;
        irisWashRef.current.style.transform = `translate3d(-50%, -50%, 0) scale3d(${s.toFixed(4)}, ${s.toFixed(4)}, 1)`;
        irisWashRef.current.style.opacity = wash > 0.002 ? "1" : "0";
      }

      // ---- ACT 2: Word-by-Word Scrubbed Intro + Hold ----
      const p2 = getProgress(act2Ref.current);
      const totalWords = STATEMENT_TOKENS.length;
      for (let i = 0; i < totalWords; i++) {
        const el = wordRefs.current[i];
        if (!el) continue;
        const startAt = 0.04 + (i / totalWords) * 0.6;
        const endAt = startAt + 0.08;
        const wT = smoothstep(startAt, endAt, p2);
        el.style.opacity = lerp(0.13, 1, wT).toFixed(3);
        el.style.transform = `translate3d(0, ${lerp(5, 0, wT).toFixed(2)}px, 0)`;
        const lineEl = accentLineRefs.current[i];
        if (lineEl) {
          const lineT = smoothstep(0.28, 1, wT);
          lineEl.style.transform = `scaleX(${lineT.toFixed(3)})`;
        }
      }

      // ---- ACT 3: Vertical-to-Horizontal Filmstrip Glide ----
      const p3 = getProgress(act3Ref.current);
      if (hTrackRef.current) {
        const trackWidth = hTrackRef.current.scrollWidth;
        const maxShift = Math.max(0, trackWidth - vw + Math.min(vw * 0.24, 240));
        const tx = -p3 * maxShift;
        hTrackRef.current.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;

        if (hProgressBarRef.current) {
          hProgressBarRef.current.style.transform = `scaleX(${p3.toFixed(4)})`;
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

      // ---- Active Act & Dock Visibility ----
      const r2 = act2Ref.current?.getBoundingClientRect();
      const r3 = act3Ref.current?.getBoundingClientRect();
      const r4 = act4Ref.current?.getBoundingClientRect();

      let curAct = 1;
      if (r4 && r4.top <= vh * 0.55) curAct = 4;
      else if (r3 && r3.top <= vh * 0.5) curAct = 3;
      else if (r2 && r2.top <= vh * 0.5) curAct = 2;

      if (curAct !== lastAct) {
        lastAct = curAct;
        setActiveAct(curAct);
      }

      const dockShouldShow = Boolean(r4 && r4.top <= vh * 0.45);
      if (dockShouldShow !== lastShowDock) {
        lastShowDock = dockShouldShow;
        window.dispatchEvent(
          new CustomEvent("canl:dock-visibility", { detail: { visible: dockShouldShow } })
        );
      }

      rafId = requestAnimationFrame(tick);
    };

    // Hide global dock while user starts at top of Act 1
    window.dispatchEvent(new CustomEvent("canl:dock-visibility", { detail: { visible: false } }));

    const onScrollTopEvent = () => {
      lenis.scrollTo(0, { duration: 1.3 });
    };
    window.addEventListener("canl:scroll-top", onScrollTopEvent);

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (glideRafId) cancelAnimationFrame(glideRafId);
      window.removeEventListener("wheel", onWheelSnap, { capture: true });
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("canl:glide-focus", onFocusCueEvent);
      window.removeEventListener("canl:scroll-top", onScrollTopEvent);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollToTarget = (selector: string) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(selector, { duration: 1.35 });
    } else {
      document.querySelector(selector)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const visibleEntries = useMemo(() => {
    if (tab === "all") return INDEX_ENTRIES;
    return INDEX_ENTRIES.filter((e) => e.kind === tab);
  }, [tab]);

  useEffect(() => {
    setHoveredIdx(null);
    setPillStyle((s) => ({ ...s, opacity: 0 }));
  }, [tab]);

  const handleRowEnter = (idx: number) => {
    setHoveredIdx(idx);
    const el = rowRefs.current[idx];
    const parent = listRef.current;
    if (!el || !parent) return;
    setPillStyle({
      top: el.offsetTop,
      height: el.offsetHeight,
      opacity: 1,
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("https://www.canl-blog.top/");
    } catch {
      // ignore
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const isDarkChrome = activeAct === 1;

  return (
    <div id="top" className="relative w-full">
      {/* Subtle Top Corner Bar during Acts 1-3 */}
      <div
        className={`fixed top-0 left-0 right-0 z-40 px-6 sm:px-10 pt-6 flex items-center justify-between pointer-events-none transition-opacity duration-400 ${
          activeAct < 4 ? "opacity-100" : "opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={() => scrollToTarget("#top")}
          className={`pointer-events-auto font-wordmark text-xl tracking-wide transition-colors duration-300 cursor-pointer ${
            isDarkChrome ? "text-[#f4f2ec]" : "text-[#161614]"
          }`}
        >
          Can<span className="italic">L</span><span className="text-[#d9480f]">.</span>
        </button>

        <button
          type="button"
          onClick={() => scrollToTarget("#blog-index")}
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono transition-all duration-300 cursor-pointer ${
            isDarkChrome
              ? "bg-white/[0.08] text-white/75 hover:bg-white/[0.15] hover:text-white ring-1 ring-white/15"
              : "bg-black/[0.05] text-[#55554f] hover:bg-black/[0.09] hover:text-[#161614]"
          }`}
        >
          <span>直达目录</span>
          <ArrowDown className="size-3" />
        </button>
      </div>

      {/* Subtle Right-Edge Vertical Scroll Caliper */}
      <aside
        aria-label="滚动进度"
        className={`hidden md:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-3 transition-opacity duration-300 ${
          activeAct === 3 ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <div className="relative w-[2px] h-28 rounded-full bg-black/10 overflow-hidden">
          <div
            ref={railFillRef}
            style={{ transform: "scaleY(0)", transformOrigin: "top" }}
            className={`absolute inset-0 transition-colors duration-300 ${
              isDarkChrome ? "bg-[#f4f2ec]" : "bg-[#161614]"
            }`}
          />
        </div>
        <div className="flex flex-col gap-1.5 font-mono text-[10px] tabular-nums">
          {[
            { num: 1, label: "01", target: "#act-focus" },
            { num: 2, label: "02", target: "#act-statement" },
            { num: 3, label: "03", target: "#act-filmstrip" },
            { num: 4, label: "04", target: "#blog-index" },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => scrollToTarget(item.target)}
              className={`cursor-pointer transition-colors duration-200 ${
                activeAct === item.num
                  ? isDarkChrome
                    ? "text-white font-semibold"
                    : "text-[#161614] font-semibold"
                  : isDarkChrome
                    ? "text-white/30 hover:text-white/70"
                    : "text-black/30 hover:text-black/70"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </aside>

      {/* =====================================================================
          ACT 1 — OPTICAL FOCUS (340vh Sticky Runway)
         ===================================================================== */}
      <section
        id="act-focus"
        ref={act1Ref}
        onPointerMove={(e) => {
          if (!act1GlowRef.current) return;
          const x = clamp((e.clientX / Math.max(window.innerWidth, 1)) * 100, 0, 100);
          const y = clamp((e.clientY / Math.max(window.innerHeight, 1)) * 100, 0, 100);
          act1GlowRef.current.style.background = `radial-gradient(500px circle at ${x.toFixed(1)}% ${y.toFixed(1)}%, rgba(244, 232, 212, 0.14), rgba(217, 72, 15, 0.035) 45%, transparent 72%)`;
        }}
        className="relative h-[270vh] w-full bg-[#090a0c]"
      >
        <div
          ref={act1StageRef}
          className="sticky top-0 h-[100svh] w-full overflow-hidden flex items-center justify-center px-6 bg-[#090a0c]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(68% 58% at 50% 48%, rgba(244, 236, 224, 0.055) 0%, rgba(16, 18, 24, 0.2) 55%, rgba(6, 7, 9, 0.92) 100%)",
            }}
          />
          <div
            ref={act1GlowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1]"
          />
          <div
            aria-hidden="true"
            className="film-grain pointer-events-none absolute inset-0 opacity-[0.045] mix-blend-overlay"
          />

          <FocusNoiseCanvas progressRef={act1ProgressRef} />

          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/[0.035]" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/[0.035]" />
          </div>

          <div
            ref={apertureRingRef}
            aria-hidden="true"
            style={{ transform: "translate(-50%, -50%) scale(1.42)", opacity: 0.14 }}
            className="pointer-events-none absolute left-1/2 top-1/2 w-[min(76vw,580px)] aspect-square rounded-full border border-white/18"
          />

          <div
            ref={viewfinderRef}
            aria-hidden="true"
            style={{ transform: "translate(-50%, -50%) scale(1.18)", opacity: 0.2 }}
            className="pointer-events-none absolute left-1/2 top-1/2 w-[min(86vw,740px)] h-[270px] sm:h-[310px] will-change-transform"
          >
            <span className="absolute left-0 top-0 w-5 h-5 border-l border-t border-white/40" />
            <span className="absolute right-0 top-0 w-5 h-5 border-r border-t border-white/40" />
            <span className="absolute left-0 bottom-0 w-5 h-5 border-l border-b border-white/40" />
            <span className="absolute right-0 bottom-0 w-5 h-5 border-r border-b border-white/40" />
          </div>

          {/* Left Vertical Coordinate */}
          <div
            ref={verticalNoteRef}
            style={{ opacity: 0, writingMode: "vertical-rl" }}
            className="hidden lg:flex items-center absolute left-10 top-1/2 -translate-y-1/2 text-[11px] font-mono tracking-[0.3em] uppercase text-white/45 select-none"
          >
            <span>CHONGQING · CN</span>
          </div>

          {/* Sculpted Editorial Wordmark + Stack + Quick Icon Links */}
          <div className="relative z-10 text-center flex flex-col items-center max-w-4xl">
            <h1
              ref={focusTitleRef}
              style={{
                filter: "blur(16px)",
                letterSpacing: "0.2em",
                opacity: 0.3,
                transform: "scale(1.08)",
              }}
              className="font-wordmark wordmark-sheen text-7xl sm:text-8xl lg:text-[128px] font-normal leading-[0.95] will-change-transform select-none"
            >
              Can<span className="italic">L</span>
              <span className="text-[#d9480f]">.</span>
            </h1>

            <p
              ref={focusSubRef}
              style={{ opacity: 0, filter: "blur(10px)", transform: "translate3d(0,14px,0)" }}
              className="mt-4 font-mono text-xs sm:text-sm text-[#c8c3b8] tracking-[0.26em] uppercase will-change-transform"
            >
              Java · AI · Full-Stack
            </p>

            {/* Quick Icon Jump Bar (appears smoothly right after focus locks) */}
            <div
              ref={focusLinksRef}
              style={{ opacity: 0, transform: "translate3d(0,14px,0)", pointerEvents: "none" }}
              className="mt-8 flex flex-wrap items-center justify-center gap-2.5 will-change-transform"
            >
              <a
                href="https://github.com/CanL7"
                target="_blank"
                rel="noreferrer"
                title="GitHub"
                className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white ring-1 ring-white/[0.12] hover:ring-white/30 text-xs font-mono transition-all duration-200 hover:-translate-y-0.5"
              >
                <Github className="size-3.5" />
                <span>GitHub</span>
              </a>

              <a
                href="https://space.bilibili.com/506886354"
                target="_blank"
                rel="noreferrer"
                title="Bilibili"
                className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white ring-1 ring-white/[0.12] hover:ring-white/30 text-xs font-mono transition-all duration-200 hover:-translate-y-0.5"
              >
                <BilibiliIcon className="size-3.5" />
                <span>Bilibili</span>
              </a>

              <a
                href="/notes"
                title="学习笔记"
                className="group inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white ring-1 ring-white/[0.12] hover:ring-white/30 text-xs font-mono transition-all duration-200 hover:-translate-y-0.5"
              >
                <BookOpen className="size-3.5" />
                <span>Notes</span>
              </a>

              <button
                type="button"
                onClick={() => scrollToTarget("#blog-index")}
                className="group inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#f5f2ea] hover:bg-white text-[#0b0b0c] text-xs font-mono font-semibold transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>Blog 目录</span>
                <ArrowDown className="size-3.5 transition-transform group-hover:translate-y-0.5" />
              </button>
            </div>
          </div>

          {/* Quiet scroll cue at rest (also clickable to glide smoothly into CanL.) */}
          <button
            type="button"
            ref={focusHintRef as unknown as React.RefObject<HTMLButtonElement>}
            onClick={() => window.dispatchEvent(new CustomEvent("canl:glide-focus"))}
            className="absolute bottom-7 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 text-[10px] font-mono tracking-[0.22em] uppercase text-white/40 hover:text-white/80 transition cursor-pointer"
          >
            <span>SCROLL</span>
            <span className="w-px h-6 bg-gradient-to-b from-white/45 to-transparent" />
          </button>

          {/* Clean GPU-composited warm-paper circular iris melting Act 1 into Act 2 */}
          <div
            ref={irisWashRef}
            aria-hidden="true"
            style={{
              transform: "translate3d(-50%, -50%, 0) scale3d(0.001, 0.001, 1)",
              opacity: 0,
            }}
            className="pointer-events-none absolute left-1/2 top-1/2 z-20 w-[160vmax] h-[160vmax] rounded-full bg-[#f2f1ed] will-change-transform"
          />
        </div>
      </section>

      {/* =====================================================================
          ACT 2 — GROUNDED INTRO + INTERACTIVE HOVER UNDERLINE KEYWORDS (250vh)
         ===================================================================== */}
      <section
        id="act-statement"
        ref={act2Ref}
        className="relative h-[250vh] w-full bg-gradient-to-b from-[#f2f1ed] via-[#f5f5f2] to-[#f7f7f5]"
      >
        <div className="sticky top-0 h-[100svh] w-full flex items-center justify-center px-6 sm:px-10">
          <div className="max-w-3xl w-full mx-auto space-y-9">
            <div className="flex items-center justify-between pb-5 border-b border-black/[0.08] font-mono text-xs tracking-[0.16em] uppercase text-[#8a8a83]">
              <span>02 / ABOUT</span>
              <span className="inline-flex items-center gap-1.5 text-[#5c5c56]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#d9480f]" />
                CQUT CS '25
              </span>
            </div>

            {/* Scrubbed Statement with Interactive Hover Effect on Marked Phrases */}
            <p className="font-display text-2xl sm:text-4xl lg:text-[40px] font-medium leading-[1.54] tracking-[-0.025em] text-[#161614]">
              {STATEMENT_TOKENS.map((tok, i) => {
                const isHovered = hoveredKeyword === i;
                if (tok.accent && tok.hoverMeta) {
                  return (
                    <span
                      key={i}
                      ref={(el) => {
                        wordRefs.current[i] = el;
                      }}
                      style={{ opacity: 0.13, transform: "translate3d(0,5px,0)" }}
                      onMouseEnter={() => setHoveredKeyword(i)}
                      onMouseLeave={() => setHoveredKeyword(null)}
                      className="relative inline-block mx-0.5 will-change-transform group"
                    >
                      <a
                        href={tok.hoverMeta.href}
                        className={`relative z-10 inline-block px-1.5 -mx-1 rounded-lg font-semibold transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isHovered
                            ? "text-white bg-[#161614] -translate-y-0.5 shadow-[0_10px_24px_-8px_rgba(217,72,15,0.45)]"
                            : "text-[#111110]"
                        }`}
                      >
                        {tok.text}
                      </a>

                      {/* Scrubbed Terracotta Underline (morphs cleanly into the dark ink pill on hover) */}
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
                        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%+14px)] z-30 w-64 sm:w-72 rounded-2xl bg-[#141416] text-[#f4f2ec] p-4 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)] ring-1 ring-white/12 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] text-left ${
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
                    style={{ opacity: 0.13, transform: "translate3d(0,5px,0)" }}
                    className="inline-block will-change-transform"
                  >
                    {tok.text}
                  </span>
                );
              })}
            </p>

            {/* Quick Tech Pills */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 text-xs font-mono text-[#6b6b66]">
              <span className="px-3 py-1 rounded-full bg-black/[0.045]">Java · SSM · SpringBoot</span>
              <span className="px-3 py-1 rounded-full bg-black/[0.045]">MySQL · Redis · ES</span>
              <span className="px-3 py-1 rounded-full bg-black/[0.045]">AI Agent · Full-Stack</span>
              <a
                href="/about"
                className="ml-auto inline-flex items-center gap-1 text-[#161614] hover:text-[#d9480f] transition"
              >
                <span>About</span>
                <ArrowUpRight className="size-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ACT 3 — VERTICAL-TO-HORIZONTAL TIMELINE FILMSTRIP (320vh Sticky Runway)
         ===================================================================== */}
      <section id="act-filmstrip" ref={act3Ref} className="relative h-[320vh] w-full bg-[#f7f7f5]">
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col justify-between py-16 sm:py-20">
          <div className="w-full max-w-[1220px] mx-auto px-6 sm:px-10 flex items-baseline justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-xs tracking-[0.18em] uppercase text-[#8a8a83]">
                03 / STACK &amp; TRACKS
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#161614]">
                在学与在做的方向
              </h2>
            </div>
            <span
              ref={hCounterRef}
              className="font-mono text-xs tabular-nums text-[#8a8a83]"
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
                  className={`group relative shrink-0 w-[82vw] sm:w-[420px] h-[380px] sm:h-[430px] rounded-[26px] p-7 sm:p-8 flex flex-col justify-between overflow-hidden transition-shadow duration-300 will-change-transform ${
                    frame.darkCard
                      ? "bg-[#141416] text-[#f2f1ec] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.55)]"
                      : "bg-white text-[#161614] ring-1 ring-black/[0.07] shadow-[0_20px_50px_-26px_rgba(0,0,0,0.12)]"
                  }`}
                >
                  <span
                    ref={(el) => {
                      cardNumRefs.current[i] = el;
                    }}
                    aria-hidden="true"
                    className={`pointer-events-none select-none absolute right-5 top-3 font-display text-[112px] font-semibold leading-none tracking-[-0.06em] will-change-transform ${
                      frame.darkCard ? "text-white/[0.06]" : "text-black/[0.045]"
                    }`}
                  >
                    {frame.num}
                  </span>

                  <div className="relative z-10 flex items-center justify-between font-mono text-xs">
                    <span className={frame.darkCard ? "text-white/55" : "text-[#8a8a83]"}>
                      {frame.date} · {frame.tag}
                    </span>
                    <ArrowUpRight
                      className={`size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                        frame.darkCard ? "text-white/50 group-hover:text-white" : "text-black/35 group-hover:text-black"
                      }`}
                    />
                  </div>

                  <div className="relative z-10 space-y-3">
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                      {frame.title}
                    </h3>
                    <p
                      className={`text-sm sm:text-[15px] leading-relaxed ${
                        frame.darkCard ? "text-white/68" : "text-[#63635e]"
                      }`}
                    >
                      {frame.body}
                    </p>
                  </div>

                  <div
                    className={`relative z-10 pt-4 border-t font-mono text-[11px] tracking-wider uppercase ${
                      frame.darkCard
                        ? "border-white/10 text-white/45"
                        : "border-black/[0.06] text-[#8a8a83]"
                    }`}
                  >
                    {frame.footer}
                  </div>
                </a>
              ))}
            </div>
          </div>

          <div className="w-full max-w-[1220px] mx-auto px-6 sm:px-10">
            <div className="relative h-[2px] w-full bg-black/[0.08] rounded-full overflow-hidden">
              <div
                ref={hProgressBarRef}
                style={{ transform: "scaleX(0)", transformOrigin: "left" }}
                className="absolute inset-0 bg-[#161614]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ACT 4 — UNIFIED ARCHITECTURAL BLOG INDEX (Matches Acts 1–3 Scale & Grammar)
         ===================================================================== */}
      <section
        id="blog-index"
        ref={act4Ref}
        className={`${
          darkBlog ? "dark bg-[#0b0b0c] text-[#ecece9]" : "bg-[#f7f7f5] text-[#161614]"
        } min-h-screen transition-colors duration-300 pt-20 pb-32 border-t border-black/[0.06] dark:border-white/[0.08]`}
      >
        <div className="max-w-[1220px] mx-auto px-6 sm:px-10 space-y-12">
          {/* Unified Section Header (Matches 02 / 03 cadence) */}
          <header className="pb-8 border-b border-black/[0.08] dark:border-white/[0.08] flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-1.5">
              <div className="font-mono text-xs tracking-[0.18em] uppercase text-[#8a8a83] dark:text-neutral-500">
                04 / INDEX
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight">
                文章与归档
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <GlassTabs
                aria-label="内容筛选"
                size="sm"
                value={tab}
                onValueChange={setTab}
                options={CRAFT_TABS}
                highlightClassName={darkBlog ? "bg-neutral-700" : "bg-white shadow-xs"}
              />

              <button
                type="button"
                onClick={() => {
                  const next = !darkBlog;
                  setDarkBlog(next);
                  document.documentElement.classList.toggle("dark", next);
                  localStorage.setItem("canl-theme", next ? "dark" : "light");
                  window.dispatchEvent(new CustomEvent("canl:theme-change", { detail: { dark: next } }));
                }}
                aria-label="切换明暗主题"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] transition cursor-pointer"
              >
                {darkBlog ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
                <span>{darkBlog ? "亮色" : "暗色"}</span>
              </button>
            </div>
          </header>

          {/* Architectural 12-Col Split: Left Obsidian Status Card + Right Spacious Editorial Index */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left 4 Cols: Obsidian Profile & Quick Status Card (echoes Act 1 & Act 3 dark cards) */}
            <aside className="lg:col-span-4 lg:sticky lg:top-12 rounded-[26px] bg-[#141416] text-[#f2f1ec] p-7 space-y-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between">
                <span className="font-wordmark text-3xl tracking-wide text-[#f5f2ea]">
                  Can<span className="italic">L</span>
                  <span className="text-[#d9480f]">.</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-white/55 tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d9480f]" />
                  {timeStr || "19:00:00"}
                </span>
              </div>

              <p className="text-sm text-white/65 leading-relaxed">
                重庆理工 25 级计科在读。Java 后端主线，工作室折腾 AI Agent，顺手做点干净的全栈页面。
              </p>

              <div className="space-y-3 pt-4 border-t border-white/10 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono uppercase tracking-wider text-white/40">Focus</span>
                  <span className="font-mono text-white/85">Elasticsearch · Agent</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono uppercase tracking-wider text-white/40">Domain</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 font-mono text-white/85 hover:text-[#ff7a45] transition cursor-pointer"
                  >
                    <span>canl-blog.top</span>
                    {copied ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3 opacity-60" />}
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
                <a
                  href="https://github.com/CanL7"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-mono text-white/80 hover:text-white transition"
                >
                  <Github className="size-3.5" />
                  <span>GitHub</span>
                </a>
                <a
                  href="https://space.bilibili.com/506886354"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-mono text-white/80 hover:text-white transition"
                >
                  <BilibiliIcon className="size-3.5" />
                  <span>Bilibili</span>
                </a>
                <a
                  href="/notes"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-mono text-white/80 hover:text-white transition"
                >
                  <BookOpen className="size-3.5" />
                  <span>Notes (15)</span>
                </a>
              </div>
            </aside>

            {/* Right 8 Cols: Spacious Gliding Index */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between font-mono text-xs text-[#8a8a83] dark:text-neutral-500">
                <span>ENTRIES</span>
                <span className="tabular-nums">
                  {hoveredIdx !== null
                    ? `${String(hoveredIdx + 1).padStart(2, "0")} / ${String(visibleEntries.length).padStart(2, "0")}`
                    : `00 / ${String(visibleEntries.length).padStart(2, "0")}`}
                </span>
              </div>

              <div
                ref={listRef}
                onMouseLeave={() => {
                  setHoveredIdx(null);
                  setPillStyle((s) => ({ ...s, opacity: 0 }));
                }}
                className="relative border-t border-black/[0.08] dark:border-white/[0.08]"
              >
                <div
                  aria-hidden="true"
                  style={{
                    transform: `translateY(${pillStyle.top}px)`,
                    height: `${pillStyle.height}px`,
                    opacity: pillStyle.opacity,
                  }}
                  className="pointer-events-none absolute left-[-16px] right-[-16px] rounded-2xl bg-white dark:bg-white/[0.05] shadow-[0_8px_28px_-12px_rgba(0,0,0,0.08)] transition-[transform,height,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />

                {visibleEntries.map((entry, idx) => (
                  <a
                    key={entry.id}
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    href={entry.href}
                    onMouseEnter={() => handleRowEnter(idx)}
                    className="relative z-10 py-6 border-b border-black/[0.07] dark:border-white/[0.07] flex items-baseline justify-between gap-4 group"
                  >
                    <div className="flex items-baseline gap-5 min-w-0">
                      <span className="font-mono text-xs tabular-nums text-[#9a9a92] dark:text-neutral-600 shrink-0">
                        {entry.num}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="font-display text-lg sm:text-xl font-medium truncate group-hover:translate-x-1 transition-transform">
                          {entry.title}
                        </div>
                        <div className="text-xs sm:text-sm text-[#787872] dark:text-neutral-500 truncate">
                          {entry.subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <span className="hidden sm:inline px-2.5 py-0.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] text-[#6b6b66] dark:text-neutral-400">
                        {entry.kindLabel}
                      </span>
                      <span className="font-mono tabular-nums text-[#8a8a83] dark:text-neutral-500">
                        {entry.date}
                      </span>
                      <ArrowUpRight className="size-4 text-[#8a8a83] group-hover:text-[#d9480f] transition-colors" />
                    </div>
                  </a>
                ))}
              </div>

              <footer className="pt-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#8a8a83] dark:text-neutral-500 font-mono">
                <span>CANL · CHONGQING</span>
                <button
                  type="button"
                  onClick={() => scrollToTarget("#top")}
                  className="hover:text-[#d9480f] transition cursor-pointer"
                >
                  BACK TO TOP ↑
                </button>
              </footer>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default ScrollStoryBlog;
