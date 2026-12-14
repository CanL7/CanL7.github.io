import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  GlassButton,
  GlassCard,
  GlassSlideToConfirm,
  GlassTabs,
  type GlassTabOption,
} from "@/components/liquid-glass";
import { OpticalBackdrop } from "@/components/OpticalBackdrop";

type SectionTab = "overview" | "writing" | "notes" | "moments" | "about";

const NAV_OPTIONS: readonly GlassTabOption<SectionTab>[] = [
  { value: "overview", label: "概览" },
  { value: "writing", label: "文章" },
  { value: "notes", label: "笔记" },
  { value: "moments", label: "碎碎念" },
  { value: "about", label: "关于" },
];

const FRAMEWORK_ROWS = [
  {
    index: "01",
    section: "WRITING · 主站原创",
    title: "只放自己亲手敲下来的思考、踩坑复盘与随笔",
    meta: "/posts",
    href: "/posts",
  },
  {
    index: "02",
    section: "VAULT · 独立笔记库",
    title: "Java / SSM / MySQL / Redis / 微服务备忘，与首页彻底解耦",
    meta: "/notes",
    href: "/notes",
  },
  {
    index: "03",
    section: "MOMENTS · 碎碎念",
    title: "纯 Markdown 维护的短句切片，不再硬编码进 TS 文件",
    meta: "/moments",
    href: "/moments",
  },
  {
    index: "04",
    section: "ABOUT · 简历名片",
    title: "个人简介、核心项目（微服务 & Agent）与友链",
    meta: "/about",
    href: "/about",
  },
];

export function OpticalHome() {
  const [tab, setTab] = useState<SectionTab>("overview");
  const [clock, setClock] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock(
        now.toLocaleTimeString("zh-CN", {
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

  const handleNav = (next: SectionTab) => {
    setTab(next);
    if (next === "overview") return;
    const routes: Record<Exclude<SectionTab, "overview">, string> = {
      writing: "/posts",
      notes: "/notes",
      moments: "/moments",
      about: "/about",
    };
    setTimeout(() => {
      window.location.href = routes[next];
    }, 260);
  };

  const handleSlideConfirm = async () => {
    await new Promise((r) => setTimeout(r, 420));
    setUnlocked(true);
    setTimeout(() => {
      window.location.href = "/notes";
    }, 360);
  };

  return (
    <div className="w-full">
      {/* FULL-VIEWPORT 100svh OPTICAL HERO — Zero SaaS clutter, pure atmosphere + real glass refraction */}
      <section className="dark relative min-h-[100svh] w-full bg-[#06070a] text-white overflow-hidden flex flex-col justify-between">
        <OpticalBackdrop />

        {/* Monumental architectural background letterforms so GlassCard & GlassTabs physically bend sharp strokes */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <span className="font-display font-semibold text-[26vw] leading-none tracking-[-0.06em] text-white/[0.045] translate-y-[-4%]">
            CANL
          </span>
        </div>

        {/* Top Architectural Bar */}
        <header className="relative z-30 w-full max-w-[1380px] mx-auto px-6 sm:px-10 pt-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 text-xs tracking-wide">
            <span className="font-display text-sm font-semibold tracking-tight text-white">
              CanL
            </span>
            <span className="hidden sm:inline text-white/25">/</span>
            <span className="hidden sm:inline font-mono text-white/50 tabular-nums">
              CQUT · {clock || "17:45:00"}
            </span>
          </div>

          {/* Center Floating Liquid Glass Navigation (WebGL2 GlassTabs on dark) */}
          <div className="hidden md:block">
            <GlassTabs
              aria-label="主导航"
              size="md"
              value={tab}
              onValueChange={handleNav}
              options={NAV_OPTIONS}
              className="bg-white/[0.08] ring-1 ring-white/15 backdrop-blur-xl"
              highlightClassName="bg-white/20"
            />
          </div>

          {/* Direction A / B Comparison Switcher */}
          <div className="inline-flex items-center rounded-full bg-white/[0.07] ring-1 ring-white/15 p-1 text-xs backdrop-blur-xl">
            <span className="px-3 py-1 rounded-full bg-white text-[#0a0a0c] font-semibold">
              A · Optical
            </span>
            <a
              href="/craft"
              className="px-3 py-1 rounded-full text-white/70 hover:text-white transition font-medium"
            >
              B · Craft
            </a>
          </div>
        </header>

        {/* Bottom-Anchored Asymmetric Hero Stage */}
        <div className="relative z-20 w-full max-w-[1380px] mx-auto px-6 sm:px-10 pb-10 sm:pb-14 pt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-end">
          {/* Left: Sculptural Editorial Typography (Not centered marketing copy!) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.18em] text-white/50">
              <span>EDITION 02</span>
              <span className="w-8 h-px bg-white/25" />
              <span>JAVA · AGENT · WRITING</span>
            </div>

            <h1 className="font-display text-5xl sm:text-7xl lg:text-[78px] font-semibold leading-[1.02] tracking-[-0.04em] text-white">
              静水流深，
              <br />
              <span className="text-white/55">写点有重量的字。</span>
            </h1>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <GlassButton
                asChild
                material="clear"
                size="lg"
                tint={0.18}
                className="text-white ring-1 ring-white/20"
                icon={<ArrowUpRight className="size-4" />}
              >
                <a href="/posts">进入原创文章</a>
              </GlassButton>

              <GlassButton
                asChild
                material="clear"
                size="lg"
                tint={0.08}
                className="text-white/85"
              >
                <a href="/craft">切换 B 版 · Craft</a>
              </GlassButton>
            </div>
          </div>

          {/* Right: Real WebGL2 GlassCard (live optical refraction over moving light) + Slide-to-Confirm */}
          <div className="lg:col-span-5 w-full">
            <GlassCard
              live
              blur={3}
              tint={0.34}
              optics={{
                tintColor: "#141821",
                borderColor: "#ffffff",
                borderAlpha: 0.34,
                borderWidth: 1,
                saturation: 1.65,
                refraction: 1.25,
              }}
              className="w-full p-6 sm:p-7 text-white space-y-6"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono tracking-[0.14em] uppercase text-white/60">
                  OPTICAL GLASS · PORTAL
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[#7cc4ff]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
                  ONLINE
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="font-display text-2xl font-semibold tracking-tight text-white">
                  公开表达与知识库分离
                </div>
                <p className="text-sm text-white/70 leading-relaxed">
                  按住拖动下方玻璃滑块，观察折射镜片弯曲后方文字与液态拉丝，拉到底进入{" "}
                  <span className="font-mono text-white">/notes</span>。
                </p>
              </div>

              <GlassSlideToConfirm
                size="lg"
                hint
                shimmer
                mirror
                pendingLabel="正在折射切换…"
                successLabel={unlocked ? "已进入 /notes" : "已解锁"}
                fillClassName="bg-[#0071e3] text-white"
                onConfirm={handleSlideConfirm}
                className="w-full"
              >
                向右滑动，进入学习笔记
              </GlassSlideToConfirm>
            </GlassCard>
          </div>
        </div>
      </section>

      {/* BAND 2: Warm Architectural Ivory — Structural Skeleton Overview */}
      <section className="bg-[#f4f3ef] text-[#161614] py-24 sm:py-32 px-6 sm:px-10">
        <div className="max-w-[1380px] mx-auto space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-8 border-b border-black/10">
            <div className="lg:col-span-7 space-y-2">
              <div className="text-xs font-mono uppercase tracking-[0.18em] text-[#78756e]">
                ARCHITECTURE · 站内结构骨架
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.03em]">
                首屏负责质感，内页只留安静阅读。
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm sm:text-base text-[#5c5952] leading-relaxed">
              玻璃折射克制地收在首屏与核心切换控件里；往下进入文章与笔记目录时，回归纯粹的纸感留白与精密索引，读长文绝不眼花。
            </p>
          </div>

          <div className="divide-y divide-black/10">
            {FRAMEWORK_ROWS.map((row) => (
              <a
                key={row.index}
                href={row.href}
                className="group py-7 sm:py-8 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-baseline transition-colors hover:bg-black/[0.025] -mx-4 px-4 rounded-2xl"
              >
                <div className="md:col-span-1 font-mono text-xs text-[#8a867e]">
                  {row.index}
                </div>
                <div className="md:col-span-3 font-mono text-xs tracking-wider uppercase text-[#5c5952]">
                  {row.section}
                </div>
                <div className="md:col-span-6 font-display text-lg sm:text-2xl font-medium text-[#161614] group-hover:translate-x-1 transition-transform">
                  {row.title}
                </div>
                <div className="md:col-span-2 flex items-center md:justify-end gap-2 font-mono text-xs text-[#78756e] group-hover:text-[#0066cc]">
                  <span>{row.meta}</span>
                  <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default OpticalHome;
