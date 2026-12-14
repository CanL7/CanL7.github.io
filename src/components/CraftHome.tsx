import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Feather,
  Github,
  Home,
  Moon,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import {
  GlassTabs,
  type GlassTabOption,
} from "@/components/liquid-glass";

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
    kindLabel: "随笔",
    title: "最近的一些反思",
    subtitle: "主站原创占位 · 真实手敲文字区",
    date: "2026.03",
    href: "/posts/review-nowadays",
  },
  {
    id: "w-02",
    num: "02",
    kind: "writing",
    kindLabel: "复盘",
    title: "技术思考与踩坑记录（框架槽位）",
    subtitle: "以后写 Elasticsearch / 微服务 / Agent 的真实纠偏",
    date: "2026.12",
    href: "/posts",
  },
  {
    id: "n-01",
    num: "03",
    kind: "notes",
    kindLabel: "知识库",
    title: "JavaWeb 与 SSM 体系整理（5 篇）",
    subtitle: "Spring / SpringMVC / MyBatis / SpringBoot / Servlet",
    date: "2026.04",
    href: "/notes",
  },
  {
    id: "n-02",
    num: "04",
    kind: "notes",
    kindLabel: "知识库",
    title: "数据库与缓存备忘（MySQL · Redis）",
    subtitle: "独立于首页之外的高速检索区",
    date: "2026.03",
    href: "/notes",
  },
  {
    id: "n-03",
    num: "05",
    kind: "notes",
    kindLabel: "知识库",
    title: "Java 核心基础（并发 · 反射 · 动态代理）",
    subtitle: "含早期 JavaSE Day1–6 手敲归档",
    date: "2026.03",
    href: "/notes",
  },
  {
    id: "m-01",
    num: "06",
    kind: "moments",
    kindLabel: "切片",
    title: "碎碎念时间流（5 条）",
    subtitle: "Markdown 驱动，随手记录当下状态",
    date: "2026.05",
    href: "/moments",
  },
];

const DOCK_ITEMS = [
  { id: "home", label: "首页", href: "/", icon: Home },
  { id: "writing", label: "文章", href: "/posts", icon: Feather },
  { id: "notes", label: "笔记", href: "/notes", icon: BookOpen },
  { id: "moments", label: "碎碎念", href: "/moments", icon: Sparkles },
  { id: "about", label: "关于", href: "/about", icon: User },
  { id: "github", label: "GitHub", href: "https://github.com/CanL7", icon: Github, external: true },
];

/**
 * Rauno.me inspired continuous magnification dock with cosine distance falloff.
 */
function MagnificationDock({ dark }: { dark: boolean }) {
  const [mouseX, setMouseX] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  return (
    <div className="fixed bottom-5 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
      <nav
        aria-label="快捷 Dock"
        onMouseMove={(e) => setMouseX(e.clientX)}
        onMouseLeave={() => {
          setMouseX(null);
          setHoveredId(null);
        }}
        className={`pointer-events-auto inline-flex items-end gap-1.5 px-2.5 py-2 rounded-2xl backdrop-blur-2xl transition-colors duration-300 ${
          dark
            ? "bg-neutral-900/80 ring-1 ring-white/12 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.75)]"
            : "bg-white/82 ring-1 ring-black/[0.08] shadow-[0_14px_36px_-10px_rgba(0,0,0,0.14)]"
        }`}
      >
        {DOCK_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          let size = 40;
          if (mouseX !== null && itemRefs.current[idx]) {
            const rect = itemRefs.current[idx]!.getBoundingClientRect();
            const center = rect.left + rect.width / 2;
            const dist = Math.abs(mouseX - center);
            const maxDist = 120;
            if (dist < maxDist) {
              const factor = Math.cos((dist / maxDist) * (Math.PI / 2));
              size = 40 + factor * factor * 20;
            }
          }

          return (
            <a
              key={item.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noreferrer" : undefined}
              onMouseEnter={() => setHoveredId(item.id)}
              style={{ width: `${size}px`, height: `${size}px` }}
              className={`relative flex items-center justify-center rounded-xl transition-[width,height,background-color] duration-150 ease-out ${
                dark
                  ? "bg-white/[0.06] hover:bg-white/[0.14] text-neutral-200 ring-1 ring-white/[0.08]"
                  : "bg-black/[0.035] hover:bg-black/[0.08] text-neutral-800 ring-1 ring-black/[0.05]"
              }`}
            >
              {hoveredId === item.id && (
                <span
                  className={`absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap pointer-events-none ${
                    dark
                      ? "bg-neutral-800 text-white ring-1 ring-white/10"
                      : "bg-neutral-900 text-white"
                  }`}
                >
                  {item.label}
                </span>
              )}
              <Icon className="size-[44%] stroke-[1.75]" />
            </a>
          );
        })}
      </nav>
    </div>
  );
}

export function CraftHome() {
  const [dark, setDark] = useState(false);
  const [tab, setTab] = useState<CraftTab>("all");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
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
      // ignore clipboard errors in restricted contexts
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={`${
        dark ? "dark bg-[#0b0b0c] text-[#ecece9]" : "bg-[#f7f7f5] text-[#161614]"
      } min-h-screen transition-colors duration-300 pb-28`}
    >
      {/* Subtle vertical Swiss architectural rail lines on wide viewports */}
      <div className="max-w-[780px] mx-auto min-h-screen border-x border-black/[0.06] dark:border-white/[0.07] px-6 sm:px-10">
        {/* Precision Studio Header */}
        <header className="pt-8 pb-6 border-b border-black/[0.07] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-semibold tracking-tight">CanL</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#6b6b66] dark:text-neutral-400">
              <span className="w-1.5 h-1.5 rounded-full bg-[#e04f16]" />
              <span>Chongqing · {timeStr || "17:45:00"}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Day / Night Studio Switch */}
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="切换明暗主题"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] transition cursor-pointer"
            >
              {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
              <span>{dark ? "亮色" : "暗色"}</span>
            </button>
          </div>
        </header>

        {/* Quiet, High-Authority Opening — Zero marketing banner */}
        <section className="py-14 sm:py-16 space-y-6">
          <p className="font-display text-2xl sm:text-[32px] font-medium leading-[1.32] tracking-[-0.028em]">
            写 Java 后端，也在折腾 AI Agent。
            <span className="text-[#787872] dark:text-neutral-500">
              {" "}
              这里不堆教程搬运，只留自己亲手想通的东西，以及一点克制的网页交互实验。
            </span>
          </p>

          {/* Compact architectural metadata strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 border-y border-black/[0.07] dark:border-white/[0.08] divide-y sm:divide-y-0 sm:divide-x divide-black/[0.07] dark:divide-white/[0.08] text-xs">
            <div className="py-3.5 pr-4 space-y-0.5">
              <div className="font-mono uppercase tracking-wider text-[11px] text-[#8a8a83] dark:text-neutral-500">
                Current Focus
              </div>
              <div className="font-medium">Elasticsearch · Agent</div>
            </div>
            <div className="py-3.5 sm:px-4 space-y-0.5">
              <div className="font-mono uppercase tracking-wider text-[11px] text-[#8a8a83] dark:text-neutral-500">
                Structure
              </div>
              <div className="font-medium">主站原创 + /notes 分离</div>
            </div>
            <div className="col-span-2 sm:col-span-1 py-3.5 sm:pl-4 flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-mono uppercase tracking-wider text-[11px] text-[#8a8a83] dark:text-neutral-500">
                  Domain
                </div>
                <div className="font-mono">canl-blog.top</div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/[0.045] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] transition cursor-pointer"
              >
                {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                <span>{copied ? "已复制" : "复制"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Precision Index Section with Real WebGL2 GlassTabs + Shared Gliding Hover Pill */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#8a8a83] dark:text-neutral-500">
                Index
              </span>
              <span className="font-mono text-xs tabular-nums text-[#8a8a83] dark:text-neutral-500">
                {hoveredIdx !== null
                  ? `${String(hoveredIdx + 1).padStart(2, "0")} / ${String(visibleEntries.length).padStart(2, "0")}`
                  : `00 / ${String(visibleEntries.length).padStart(2, "0")}`}
              </span>
            </div>

            <GlassTabs
              aria-label="内容筛选"
              size="sm"
              value={tab}
              onValueChange={setTab}
              options={CRAFT_TABS}
              highlightClassName={dark ? "bg-neutral-700" : "bg-white shadow-xs"}
            />
          </div>

          <div
            ref={listRef}
            onMouseLeave={() => {
              setHoveredIdx(null);
              setPillStyle((s) => ({ ...s, opacity: 0 }));
            }}
            className="relative border-t border-black/[0.07] dark:border-white/[0.08]"
          >
            {/* Shared smooth gliding hover highlight (signature Rauno / Linear interaction) */}
            <div
              aria-hidden="true"
              style={{
                transform: `translateY(${pillStyle.top}px)`,
                height: `${pillStyle.height}px`,
                opacity: pillStyle.opacity,
              }}
              className="pointer-events-none absolute left-[-12px] right-[-12px] rounded-xl bg-black/[0.04] dark:bg-white/[0.055] transition-[transform,height,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />

            {visibleEntries.map((entry, idx) => (
              <a
                key={entry.id}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                href={entry.href}
                onMouseEnter={() => handleRowEnter(idx)}
                className="relative z-10 py-4 border-b border-black/[0.06] dark:border-white/[0.07] flex items-baseline justify-between gap-4 group"
              >
                <div className="flex items-baseline gap-4 min-w-0">
                  <span className="font-mono text-xs tabular-nums text-[#9a9a92] dark:text-neutral-600 shrink-0">
                    {entry.num}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[15px] font-medium truncate group-hover:translate-x-0.5 transition-transform">
                      {entry.title}
                    </div>
                    <div className="text-xs text-[#787872] dark:text-neutral-500 truncate">
                      {entry.subtitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span className="hidden sm:inline px-2 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.07] text-[#6b6b66] dark:text-neutral-400">
                    {entry.kindLabel}
                  </span>
                  <span className="font-mono tabular-nums text-[#8a8a83] dark:text-neutral-500">
                    {entry.date}
                  </span>
                  <ArrowUpRight className="size-3.5 text-[#8a8a83] opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Quiet Colophon */}
        <footer className="mt-16 pt-6 border-t border-black/[0.07] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-[#8a8a83] dark:text-neutral-500">
          <span>CanL · CQUT CS '25</span>
          <a href="/about" className="hover:text-inherit transition font-mono">
            ABOUT ↗
          </a>
        </footer>
      </div>

      {/* Bottom Rauno-style Magnification Dock */}
      <MagnificationDock dark={dark} />
    </div>
  );
}

export default CraftHome;
