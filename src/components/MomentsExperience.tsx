import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { GlassTabs, type GlassTabOption } from "@/components/liquid-glass";

export interface MomentItem {
  id: string;
  date: string;
  tag: string;
  html: string;
}

type ViewMode = "timeline" | "tunnel";

const VIEW_OPTIONS: readonly GlassTabOption<ViewMode>[] = [
  { value: "timeline", label: "时间轴" },
  { value: "tunnel", label: "隧道" },
];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function DepthTunnel({ items }: { items: MomentItem[] }) {
  const maxIdx = Math.max(0, items.length - 1);
  const [pos, setPos] = useState(0);
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const velRef = useRef(0);
  const draggingRef = useRef(false);
  const lastYRef = useRef(0);
  const lastXRef = useRef(0);
  const wheelLockTimer = useRef<number | null>(null);
  const isWheelingRef = useRef(false);

  // Smooth spring-inertia animation loop
  useEffect(() => {
    let raf = 0;

    const loop = () => {
      if (!draggingRef.current) {
        if (Math.abs(velRef.current) > 0.0008) {
          posRef.current = clamp(posRef.current + velRef.current, -0.25, maxIdx + 0.25);
          velRef.current *= 0.86;
          targetRef.current = clamp(Math.round(posRef.current), 0, maxIdx);
        } else {
          velRef.current = 0;
          const diff = targetRef.current - posRef.current;
          if (Math.abs(diff) > 0.0006) {
            posRef.current += diff * 0.14;
          } else {
            posRef.current = targetRef.current;
          }
        }
      }

      setPos(posRef.current);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [maxIdx]);

  // Non-passive wheel handler on the 3D tunnel stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      isWheelingRef.current = true;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      velRef.current = clamp(velRef.current + delta * 0.00095, -0.28, 0.28);

      if (wheelLockTimer.current) window.clearTimeout(wheelLockTimer.current);
      wheelLockTimer.current = window.setTimeout(() => {
        isWheelingRef.current = false;
        targetRef.current = clamp(Math.round(posRef.current), 0, maxIdx);
      }, 110);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      if (wheelLockTimer.current) window.clearTimeout(wheelLockTimer.current);
    };
  }, [maxIdx]);

  // Keyboard arrow navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        velRef.current = 0;
        targetRef.current = clamp(Math.round(targetRef.current) + 1, 0, maxIdx);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        velRef.current = 0;
        targetRef.current = clamp(Math.round(targetRef.current) - 1, 0, maxIdx);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [maxIdx]);

  const jumpTo = (idx: number) => {
    velRef.current = 0;
    targetRef.current = clamp(idx, 0, maxIdx);
  };

  const activeIndex = clamp(Math.round(pos), 0, maxIdx);

  return (
    <div className="space-y-5">
      {/* 3D Depth Stage */}
      <div
        ref={stageRef}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button, a")) return;
          draggingRef.current = true;
          setDragging(true);
          velRef.current = 0;
          lastYRef.current = e.clientY;
          lastXRef.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dy = e.clientY - lastYRef.current;
          const dx = e.clientX - lastXRef.current;
          lastYRef.current = e.clientY;
          lastXRef.current = e.clientX;
          const primary = Math.abs(dy) >= Math.abs(dx) ? -dy : -dx;
          const step = primary * 0.0055;
          posRef.current = clamp(posRef.current + step, -0.25, maxIdx + 0.25);
          velRef.current = clamp(step * 1.15, -0.24, 0.24);
        }}
        onPointerUp={(e) => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          setDragging(false);
          targetRef.current = clamp(Math.round(posRef.current + velRef.current * 2.5), 0, maxIdx);
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
          setDragging(false);
          targetRef.current = clamp(Math.round(posRef.current), 0, maxIdx);
        }}
        className={`relative h-[370px] sm:h-[410px] w-full rounded-[28px] overflow-hidden select-none touch-none bg-[#efeee9] dark:bg-[#101114] ring-1 ring-black/[0.07] dark:ring-white/[0.09] ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{ perspective: "1050px" }}
      >
        {/* Subtle Architectural Tunnel Perspective Rings */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {[0.92, 0.68, 0.46, 0.28].map((scale, i) => (
            <div
              key={i}
              style={{
                width: `${scale * 88}%`,
                height: `${scale * 82}%`,
                opacity: 0.28 - i * 0.04,
              }}
              className="absolute rounded-[28px] border border-black/[0.09] dark:border-white/[0.09]"
            />
          ))}
          <div className="absolute inset-x-0 top-1/2 h-px bg-black/[0.04] dark:bg-white/[0.04]" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-black/[0.04] dark:bg-white/[0.04]" />
        </div>

        {/* Depth Coordinate HUD (minimal corners) */}
        <div className="pointer-events-none absolute top-5 left-6 right-6 z-30 flex items-center justify-between font-mono text-[11px] tracking-[0.16em] uppercase text-[#787872] dark:text-neutral-500">
          <span>Z-AXIS · {String(activeIndex + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</span>
          <span className="tabular-nums">{items[activeIndex]?.date}</span>
        </div>

        {/* 3D Card Stack along Z-Axis */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ transformStyle: "preserve-3d" }}
        >
          {items.map((item, idx) => {
            const rel = idx - pos; // 0 = active, >0 = deeper into tunnel, <0 = behind camera
            const hidden = rel < -0.9 || rel > 3.6;
            if (hidden) return null;

            const z = rel >= 0 ? -rel * 235 : -rel * 210;
            const y = rel >= 0 ? -rel * 34 : -rel * 46;
            const scale = rel >= 0 ? Math.max(0.55, 1 - rel * 0.09) : 1 + Math.abs(rel) * 0.14;
            const opacity =
              rel >= 0
                ? clamp(1 - rel * 0.28, 0, 1)
                : clamp(1 - Math.abs(rel) * 1.35, 0, 1);
            const blur =
              rel > 0.15
                ? Math.min(4.5, (rel - 0.15) * 1.45)
                : rel < -0.1
                  ? Math.min(5, Math.abs(rel + 0.1) * 5)
                  : 0;
            const zIndex = Math.round(50 - Math.abs(rel) * 10);
            const isFront = Math.abs(rel) < 0.35;

            return (
              <article
                key={item.id}
                onClick={() => {
                  if (!isFront) jumpTo(idx);
                }}
                style={{
                  transform: `translate3d(0, ${y.toFixed(1)}px, ${z.toFixed(1)}px) scale(${scale.toFixed(4)})`,
                  opacity: opacity.toFixed(3),
                  filter: blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : "none",
                  zIndex,
                  pointerEvents: rel < -0.25 ? "none" : "auto",
                }}
                className={`absolute w-[86%] max-w-[560px] rounded-[24px] p-6 sm:p-8 will-change-transform transition-shadow duration-300 ${
                  isFront
                    ? "bg-white dark:bg-[#17181d] ring-1 ring-black/[0.08] dark:ring-white/[0.14] shadow-[0_30px_70px_-24px_rgba(0,0,0,0.22)] dark:shadow-[0_30px_70px_-24px_rgba(0,0,0,0.8)]"
                    : "bg-white/92 dark:bg-[#15161b]/95 ring-1 ring-black/[0.06] dark:ring-white/[0.08] cursor-pointer"
                }`}
              >
                <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-black/[0.07] dark:border-white/[0.08]">
                  <div className="flex items-center gap-2.5 font-mono text-xs text-[#8a8a83] dark:text-neutral-400">
                    <span className="w-2 h-2 rounded-full bg-[#d9480f]" />
                    <span className="tabular-nums">{item.date}</span>
                    <span>·</span>
                    <span className="px-2 py-0.5 rounded-full bg-black/[0.045] dark:bg-white/[0.08] text-[#161614] dark:text-[#ecece9]">
                      {item.tag}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#9a9a92] dark:text-neutral-500">
                    #{String(idx + 1).padStart(2, "0")}
                  </span>
                </div>

                <div
                  className="prose max-w-none craft-prose text-[15px] sm:text-[17px] leading-[1.85] prose-p:m-0"
                  dangerouslySetInnerHTML={{ __html: item.html }}
                />
              </article>
            );
          })}
        </div>

        <div className="pointer-events-none absolute bottom-4 inset-x-6 flex items-center justify-between font-mono text-[10px] tracking-[0.14em] uppercase text-[#8a8a83] dark:text-neutral-500">
          <span>滚轮 / 拖拽穿梭</span>
          <span>↑ ↓ 切换</span>
        </div>
      </div>

      {/* Tactile Depth Controls & Scrubber */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          disabled={activeIndex <= 0}
          onClick={() => jumpTo(activeIndex - 1)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-mono bg-white dark:bg-white/[0.06] ring-1 ring-black/[0.07] dark:ring-white/[0.1] text-[#161614] dark:text-[#ecece9] hover:ring-[#d9480f]/50 disabled:opacity-35 transition cursor-pointer"
        >
          <ChevronLeft className="size-3.5" />
          <span>更近</span>
        </button>

        <div className="flex items-center gap-2">
          {items.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`跳转到 ${item.date}`}
                onClick={() => jumpTo(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] cursor-pointer ${
                  active
                    ? "w-7 bg-[#d9480f]"
                    : "w-2 bg-black/[0.15] dark:bg-white/[0.2] hover:bg-black/35 dark:hover:bg-white/45"
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          disabled={activeIndex >= maxIdx}
          onClick={() => jumpTo(activeIndex + 1)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-mono bg-white dark:bg-white/[0.06] ring-1 ring-black/[0.07] dark:ring-white/[0.1] text-[#161614] dark:text-[#ecece9] hover:ring-[#d9480f]/50 disabled:opacity-35 transition cursor-pointer"
        >
          <span>更早</span>
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export function MomentsExperience({ items }: { items: MomentItem[] }) {
  const [mode, setMode] = useState<ViewMode>("timeline");

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <GlassTabs
          aria-label="碎碎念视图模式"
          size="sm"
          value={mode}
          onValueChange={setMode}
          options={VIEW_OPTIONS}
          highlightClassName="bg-white dark:bg-neutral-700 shadow-xs"
        />
        <span className="font-mono text-xs tabular-nums text-[#8a8a83] dark:text-neutral-500">
          {String(items.length).padStart(2, "0")} LOGS
        </span>
      </div>

      {mode === "tunnel" ? (
        <DepthTunnel items={items} />
      ) : (
        <div className="relative border-l border-black/[0.1] dark:border-white/[0.12] pl-7 sm:pl-10 ml-2 space-y-10">
          {items.map((item) => (
            <article key={item.id} className="relative space-y-2.5">
              <span
                aria-hidden="true"
                className="absolute -left-[33px] sm:-left-[45px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#d9480f] ring-4 ring-[#f7f7f5] dark:ring-[#12151e]"
              />

              <div className="flex items-center gap-2.5 font-mono text-xs text-[#8a8a83] dark:text-neutral-500">
                <span className="tabular-nums">{item.date}</span>
                <span>·</span>
                <span className="px-2 py-0.5 rounded-full bg-black/[0.045] dark:bg-white/[0.08] text-[#161614] dark:text-[#ecece9]">
                  {item.tag}
                </span>
              </div>

              <div className="rounded-[20px] bg-white dark:bg-white/[0.04] ring-1 ring-black/[0.06] dark:ring-white/[0.08] p-5 sm:p-6">
                <div
                  className="prose max-w-none craft-prose text-[15px] sm:text-base prose-p:m-0"
                  dangerouslySetInnerHTML={{ __html: item.html }}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default MomentsExperience;
