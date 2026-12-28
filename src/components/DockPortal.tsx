import { useEffect, useRef, useState } from "react";
import { navigate } from "astro:transitions/client";
import { BookOpen, Feather, Github, Home, Sparkles, User } from "lucide-react";
import { BackToTop } from "@/components/BackToTop";

type DockId = "home" | "writing" | "notes" | "moments" | "about" | "github";

interface DockItem {
  id: DockId;
  label: string;
  sublabel: string;
  href: string;
  icon: typeof Home;
  external?: boolean;
}

const DOCK_ITEMS: DockItem[] = [
  { id: "home", label: "首页", sublabel: "CANL · HOME", href: "/", icon: Home },
  { id: "writing", label: "文章", sublabel: "WRITING · 文章", href: "/posts", icon: Feather },
  { id: "notes", label: "笔记", sublabel: "NOTES · 知识库", href: "/notes", icon: BookOpen },
  { id: "moments", label: "碎碎念", sublabel: "MOMENTS · 切片", href: "/moments", icon: Sparkles },
  { id: "about", label: "关于", sublabel: "PROFILE · 关于", href: "/about", icon: User },
  {
    id: "github",
    label: "GitHub",
    sublabel: "GITHUB",
    href: "https://github.com/CanL7",
    icon: Github,
    external: true,
  },
];

interface PortalState {
  id: Exclude<DockId, "github">;
  phase: "entering" | "holding" | "exiting";
  originX: number;
  originY: number;
  originW: number;
  originH: number;
  bg: string;
  fg: string;
  sublabel: string;
}

function getActiveDockId(pathname: string): DockId {
  if (pathname.startsWith("/posts")) return "writing";
  if (pathname.startsWith("/notes")) return "notes";
  if (pathname.startsWith("/moments")) return "moments";
  if (pathname.startsWith("/about")) return "about";
  return "home";
}

const SLOT_SIZE = 42;
const SLOT_GAP = 6;
const NAV_PAD = 6;

function getSlotLeft(idx: number) {
  return NAV_PAD + idx * (SLOT_SIZE + SLOT_GAP);
}

function getSlotCenter(idx: number) {
  return getSlotLeft(idx) + SLOT_SIZE / 2;
}

function computeDockTransform(idx: number, mouseRelX: number | null) {
  if (mouseRelX === null) {
    return { scale: 1, liftY: 0, pushX: 0 };
  }
  const center = getSlotCenter(idx);
  const signed = center - mouseRelX;
  const dist = Math.abs(signed);
  const maxDist = 112;
  if (dist >= maxDist) {
    return { scale: 1, liftY: 0, pushX: 0 };
  }
  const wave = Math.cos((dist / maxDist) * (Math.PI / 2));
  const factor = wave * wave;
  const scale = 1 + factor * 0.32;
  const liftY = factor * 10;
  // Purely deterministic neighbor breathing room (never reads layout rects -> zero jitter)
  const pushX = Math.sign(signed) * Math.sin((dist / maxDist) * Math.PI) * 5;
  return { scale, liftY, pushX };
}

export function DockPortal() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "/"
  );
  const [dark, setDark] = useState(false);
  const [visible, setVisible] = useState(true);
  const [isTouch, setIsTouch] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [mouseRelX, setMouseRelX] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [portal, setPortal] = useState<PortalState | null>(null);

  const navRef = useRef<HTMLElement | null>(null);
  const navHoveredRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const portalLock = useRef(false);
  const failsafeTimer = useRef<number | null>(null);

  const activeId = getActiveDockId(pathname);
  const dockDark = dark;

  // Desktop macOS-style bottom-edge auto-hide (touch devices stay visible)
  useEffect(() => {
    const mq = window.matchMedia("(hover: none), (pointer: coarse)");
    const syncTouch = () => setIsTouch(mq.matches);
    syncTouch();
    mq.addEventListener?.("change", syncTouch);

    const clearHide = () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const scheduleHide = () => {
      if (hideTimerRef.current || navHoveredRef.current) return;
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null;
        if (!navHoveredRef.current) setDockOpen(false);
      }, 280);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (mq.matches) return;
      const distFromBottom = window.innerHeight - e.clientY;
      if (distFromBottom <= 62) {
        clearHide();
        setDockOpen(true);
      } else if (distFromBottom > 116 && !navHoveredRef.current) {
        scheduleHide();
      }
    };

    const onDocLeave = () => {
      if (!mq.matches && !navHoveredRef.current) scheduleHide();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onDocLeave);
    return () => {
      clearHide();
      mq.removeEventListener?.("change", syncTouch);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onDocLeave);
    };
  }, []);

  // Sync theme, pathname, and scroll visibility across Astro ClientRouter transitions
  useEffect(() => {
    const syncTheme = () => {
      const isDark = document.documentElement.classList.contains("dark");
      setDark(isDark);
    };

    const syncRoute = () => {
      const p = window.location.pathname;
      setPathname(p);
      syncTheme();
      if (p !== "/") {
        setVisible(true);
      }
      // If a portal transition was active, fade it out smoothly now that the new page is mounted
      setPortal((prev) => {
        if (!prev) return null;
        if (failsafeTimer.current) {
          window.clearTimeout(failsafeTimer.current);
          failsafeTimer.current = null;
        }
        window.setTimeout(() => {
          setPortal(null);
          portalLock.current = false;
        }, 320);
        return { ...prev, phase: "exiting" };
      });
    };

    const onDockVis = (e: Event) => {
      const detail = (e as CustomEvent<{ visible: boolean }>).detail;
      if (typeof detail?.visible === "boolean") {
        setVisible(detail.visible);
      }
    };

    const onThemeChange = () => syncTheme();

    syncTheme();
    if (window.location.pathname !== "/") setVisible(true);

    document.addEventListener("astro:after-swap", syncRoute);
    document.addEventListener("astro:page-load", syncRoute);
    window.addEventListener("canl:dock-visibility", onDockVis);
    window.addEventListener("canl:theme-change", onThemeChange);
    return () => {
      document.removeEventListener("astro:after-swap", syncRoute);
      document.removeEventListener("astro:page-load", syncRoute);
      window.removeEventListener("canl:dock-visibility", onDockVis);
      window.removeEventListener("canl:theme-change", onThemeChange);
    };
  }, []);

  const triggerPortal = (item: DockItem, el: HTMLAnchorElement) => {
    if (item.external || portalLock.current) return;

    const current = window.location.pathname.replace(/\/+$/, "") || "/";
    const target = item.href.replace(/\/+$/, "") || "/";

    // Already on target page: smooth scroll back to top
    if (current === target) {
      window.dispatchEvent(new CustomEvent("canl:scroll-top"));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const rect = el.getBoundingClientRect();
    const isDarkNow = document.documentElement.classList.contains("dark");
    const id = item.id as Exclude<DockId, "github">;

    // Match destination page's actual canvas color so the handoff is seamless
    const bg = id === "home"
      ? (isDarkNow ? "#0d0f17" : "#f3f1ea")
      : (isDarkNow ? "#12151e" : "#f7f7f5");
    const fg = isDarkNow ? "#f4f2ec" : "#161614";

    portalLock.current = true;
    navHoveredRef.current = false;
    setDockOpen(false);
    setHoveredId(null);
    setMouseRelX(null);

    setPortal({
      id,
      phase: "entering",
      originX: rect.left + rect.width / 2,
      originY: rect.top + rect.height / 2,
      originW: rect.width,
      originH: rect.height,
      bg,
      fg,
      sublabel: item.sublabel,
    });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setPortal((prev) => (prev ? { ...prev, phase: "holding" } : null));
      });
    });

    window.setTimeout(() => {
      setPathname(item.href);
      navigate(item.href);
    }, 430);

    failsafeTimer.current = window.setTimeout(() => {
      setPortal(null);
      portalLock.current = false;
    }, 1500);
  };

  const PortalIcon =
    portal ? DOCK_ITEMS.find((i) => i.id === portal.id)?.icon ?? Home : Home;

  return (
    <>
      {/* ================= FULLSCREEN MORPH PORTAL OVERLAY ================= */}
      {portal && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[100] pointer-events-none overflow-hidden"
          style={{
            opacity: portal.phase === "exiting" ? 0 : 1,
            transition: "opacity 300ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* 1) NOTES (BookOpen): Two symmetrical pages hinge open from the center spine */}
          {portal.id === "notes" ? (
            <>
              <div
                className="absolute inset-0"
                style={{
                  backgroundColor: portal.bg,
                  clipPath:
                    portal.phase === "entering"
                      ? `inset(${portal.originY - portal.originH / 2}px ${
                          window.innerWidth - (portal.originX + portal.originW / 2)
                        }px ${window.innerHeight - (portal.originY + portal.originH / 2)}px ${
                          portal.originX - portal.originW / 2
                        }px round 16px)`
                      : "inset(0px 0px 0px 0px round 0px)",
                  transition: "clip-path 420ms cubic-bezier(0.76, 0, 0.24, 1)",
                }}
              />
              <div
                className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2"
                style={{
                  background:
                    portal.fg === "#f4f2ec"
                      ? "linear-gradient(to bottom, transparent, rgba(255,255,255,0.22), transparent)"
                      : "linear-gradient(to bottom, transparent, rgba(0,0,0,0.14), transparent)",
                  transform:
                    portal.phase === "holding" ? "scaleY(1)" : "scaleY(0)",
                  transition: "transform 360ms cubic-bezier(0.22, 1, 0.36, 1) 80ms",
                }}
              />
              <div
                className="absolute inset-y-0 left-0 w-1/2 origin-right"
                style={{
                  backgroundColor: portal.fg === "#f4f2ec" ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.025)",
                  transform:
                    portal.phase === "entering"
                      ? "scaleX(0)"
                      : portal.phase === "holding"
                        ? "scaleX(1)"
                        : "translateX(-12%)",
                  transition: "transform 400ms cubic-bezier(0.76, 0, 0.24, 1)",
                }}
              />
              <div
                className="absolute inset-y-0 right-0 w-1/2 origin-left"
                style={{
                  backgroundColor: portal.fg === "#f4f2ec" ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.015)",
                  transform:
                    portal.phase === "entering"
                      ? "scaleX(0)"
                      : portal.phase === "holding"
                        ? "scaleX(1)"
                        : "translateX(12%)",
                  transition: "transform 400ms cubic-bezier(0.76, 0, 0.24, 1)",
                }}
              />
            </>
          ) : portal.id === "moments" || portal.id === "home" ? (
            /* 2) MOMENTS (Sparkles) & HOME (Aperture Iris): Smooth radial circle burst from exact icon coordinates */
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: portal.bg,
                clipPath:
                  portal.phase === "entering"
                    ? `circle(22px at ${portal.originX}px ${portal.originY}px)`
                    : `circle(150vmax at ${portal.originX}px ${portal.originY}px)`,
                transition: "clip-path 440ms cubic-bezier(0.76, 0, 0.24, 1)",
              }}
            />
          ) : (
            /* 3) WRITING (Feather) & ABOUT (Obsidian Shutter): Rounded tile morphs smoothly from exact icon rect to full viewport */
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: portal.bg,
                clipPath:
                  portal.phase === "entering"
                    ? `inset(${portal.originY - portal.originH / 2}px ${
                        window.innerWidth - (portal.originX + portal.originW / 2)
                      }px ${window.innerHeight - (portal.originY + portal.originH / 2)}px ${
                        portal.originX - portal.originW / 2
                      }px round 16px)`
                    : "inset(0px 0px 0px 0px round 0px)",
                transition: "clip-path 420ms cubic-bezier(0.76, 0, 0.24, 1)",
              }}
            />
          )}

          {/* Center Signature Icon Choreography per Route */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-4"
            style={{ color: portal.fg }}
          >
            {portal.id === "about" && (
              <div
                className="absolute w-56 h-36 pointer-events-none"
                style={{
                  opacity: portal.phase === "holding" ? 0.55 : 0,
                  transform: portal.phase === "holding" ? "scale(1)" : "scale(1.25)",
                  transition: "all 360ms cubic-bezier(0.22, 1, 0.36, 1) 60ms",
                }}
              >
                <span
                  className="absolute left-0 top-0 w-4 h-4 border-l border-t"
                  style={{ borderColor: portal.fg === "#f4f2ec" ? "rgba(255,255,255,0.5)" : "rgba(22,22,20,0.38)" }}
                />
                <span
                  className="absolute right-0 top-0 w-4 h-4 border-r border-t"
                  style={{ borderColor: portal.fg === "#f4f2ec" ? "rgba(255,255,255,0.5)" : "rgba(22,22,20,0.38)" }}
                />
                <span
                  className="absolute left-0 bottom-0 w-4 h-4 border-l border-b"
                  style={{ borderColor: portal.fg === "#f4f2ec" ? "rgba(255,255,255,0.5)" : "rgba(22,22,20,0.38)" }}
                />
                <span
                  className="absolute right-0 bottom-0 w-4 h-4 border-r border-b"
                  style={{ borderColor: portal.fg === "#f4f2ec" ? "rgba(255,255,255,0.5)" : "rgba(22,22,20,0.38)" }}
                />
              </div>
            )}

            {portal.id === "moments" && (
              <div
                className="absolute w-28 h-28 rounded-full border border-[#d9480f]/40 pointer-events-none"
                style={{
                  opacity: portal.phase === "holding" ? 0 : 0.85,
                  transform: portal.phase === "holding" ? "scale(2.6)" : "scale(0.5)",
                  transition: "all 460ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
            )}

            {portal.id === "home" && (
              <div
                className="absolute w-40 h-40 rounded-full border pointer-events-none"
                style={{
                  borderColor: portal.fg === "#f4f2ec" ? "rgba(255,255,255,0.28)" : "rgba(22,22,20,0.22)",
                  opacity: portal.phase === "holding" ? 0.55 : 0,
                  transform: portal.phase === "holding" ? "scale(1)" : "scale(1.8)",
                  transition: "all 400ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
            )}

            <div
              style={{
                opacity: portal.phase === "holding" ? 1 : 0,
                transform:
                  portal.phase === "holding"
                    ? portal.id === "moments"
                      ? "scale(1) rotate(90deg)"
                      : portal.id === "writing"
                        ? "scale(1) rotate(-8deg)"
                        : "scale(1)"
                    : "scale(0.55)",
                transition: "all 340ms cubic-bezier(0.22, 1, 0.36, 1) 50ms",
              }}
            >
              <PortalIcon className="size-8 stroke-[1.5]" />
            </div>

            {portal.id === "writing" && (
              <div
                className="w-28 h-[2px] rounded-full bg-[#d9480f] origin-left"
                style={{
                  transform: portal.phase === "holding" ? "scaleX(1)" : "scaleX(0)",
                  transition: "transform 340ms cubic-bezier(0.22, 1, 0.36, 1) 90ms",
                }}
              />
            )}

            <span
              className="font-mono text-[11px] tracking-[0.24em] uppercase"
              style={{
                opacity: portal.phase === "holding" ? 0.6 : 0,
                transform: portal.phase === "holding" ? "translateY(0)" : "translateY(8px)",
                transition: "all 300ms cubic-bezier(0.22, 1, 0.36, 1) 90ms",
              }}
            >
              {portal.sublabel}
            </span>
          </div>
        </div>
      )}

      {/* ================= FLOATING SCROLL PROGRESS BACK-TO-TOP ================= */}
      <BackToTop dark={dockDark} />

      {/* ================= AUTO-HIDE BOTTOM INDICATOR PILL (DESKTOP AT REST) ================= */}
      {!isTouch && visible && (
        <div
          className={`fixed bottom-2.5 left-0 right-0 z-40 flex justify-center pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            dockOpen ? "opacity-0 translate-y-2" : "opacity-100 translate-y-0"
          }`}
        >
          <button
            type="button"
            aria-label="展开快捷导航栏"
            onMouseEnter={() => setDockOpen(true)}
            onClick={() => setDockOpen(true)}
            className="pointer-events-auto group px-6 py-2 cursor-pointer outline-none"
          >
            <span
              className="block w-14 h-[4px] rounded-full transition-all duration-300 group-hover:w-20 group-hover:bg-[#d9480f]"
              style={{
                backgroundColor: dockDark ? "rgba(255, 255, 255, 0.28)" : "rgba(22, 22, 20, 0.22)",
              }}
            />
          </button>
        </div>
      )}

      {/* ================= PERSISTENT PRISM-GLASS MAGNIFICATION DOCK ================= */}
      <div
        className={`fixed bottom-5 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible && (isTouch || dockOpen)
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-[78px]"
        }`}
      >
        <nav
          ref={navRef}
          aria-label="快捷 Dock"
          onMouseEnter={() => {
            navHoveredRef.current = true;
            if (hideTimerRef.current) {
              window.clearTimeout(hideTimerRef.current);
              hideTimerRef.current = null;
            }
            setDockOpen(true);
          }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setMouseRelX(e.clientX - rect.left);
          }}
          onMouseLeave={() => {
            navHoveredRef.current = false;
            setMouseRelX(null);
            setHoveredId(null);
            if (!isTouch) {
              if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
              hideTimerRef.current = window.setTimeout(() => {
                hideTimerRef.current = null;
                if (!navHoveredRef.current) setDockOpen(false);
              }, 260);
            }
          }}
          onFocus={() => setDockOpen(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null) && !isTouch) {
              setDockOpen(false);
            }
          }}
          style={{
            backgroundColor: dockDark ? "rgba(22, 26, 38, 0.88)" : "rgba(255, 255, 255, 0.9)",
            border: dockDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(0, 0, 0, 0.08)",
            boxShadow: dockDark
              ? "0 18px 44px -10px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(255,255,255,0.08)"
              : "0 16px 38px -10px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255,255,255,0.9)",
            padding: `${NAV_PAD}px`,
            gap: `${SLOT_GAP}px`,
          }}
          className={`${
            visible && (isTouch || dockOpen) ? "pointer-events-auto" : "pointer-events-none"
          } relative inline-flex items-end rounded-2xl backdrop-blur-2xl transition-colors duration-300`}
        >
          {/* DawnUI Prism-Dock Optical Glass Lens (tracks exact GPU jump transform of target slot) */}
          {(() => {
            const targetId = hoveredId ?? activeId;
            const targetIdx = Math.max(
              0,
              DOCK_ITEMS.findIndex((i) => i.id === targetId)
            );
            const { scale, liftY, pushX } = computeDockTransform(targetIdx, mouseRelX);
            const lensX = getSlotLeft(targetIdx) + pushX;
            return (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 bottom-[6px] rounded-xl will-change-transform"
                style={{
                  width: `${SLOT_SIZE}px`,
                  height: `${SLOT_SIZE}px`,
                  transformOrigin: "bottom center",
                  transform: `translate3d(${lensX.toFixed(2)}px, ${(-liftY).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
                  transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
                  background: dockDark
                    ? "linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.09) 60%, rgba(217,72,15,0.14) 100%)"
                    : hoveredId && hoveredId !== activeId
                      ? "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(242,240,235,0.86) 65%, rgba(217,72,15,0.09) 100%)"
                      : "linear-gradient(180deg, rgba(28,28,26,0.96) 0%, rgba(22,22,20,0.98) 100%)",
                  boxShadow: dockDark
                    ? "inset 0 1px 0 rgba(255,255,255,0.36), inset 0 -1px 0 rgba(217,72,15,0.25), 0 8px 20px -6px rgba(0,0,0,0.65)"
                    : hoveredId && hoveredId !== activeId
                      ? "inset 0 1px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(217,72,15,0.2), 0 8px 18px -6px rgba(0,0,0,0.14), 0 0 0 1px rgba(0,0,0,0.06)"
                      : "inset 0 1px 0 rgba(255,255,255,0.22), 0 8px 18px -6px rgba(0,0,0,0.32)",
                }}
              />
            );
          })()}

          {DOCK_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            const isHovered = hoveredId === item.id;
            const isLensTarget = (hoveredId ?? activeId) === item.id;
            const { scale, liftY, pushX } = computeDockTransform(idx, mouseRelX);

            const iconColor = dockDark
              ? isLensTarget || isActive
                ? "#ffffff"
                : "#b8b8b2"
              : isActive && (!hoveredId || hoveredId === activeId)
                ? "#ffffff"
                : isLensTarget
                  ? "#161614"
                  : "#3a3a36";

            return (
              <a
                key={item.id}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noreferrer" : undefined}
                onClick={(e) => {
                  if (!item.external) {
                    e.preventDefault();
                    triggerPortal(item, e.currentTarget);
                  }
                }}
                onMouseEnter={() => setHoveredId(item.id)}
                style={{
                  width: `${SLOT_SIZE}px`,
                  height: `${SLOT_SIZE}px`,
                  color: iconColor,
                  transformOrigin: "bottom center",
                  transform: `translate3d(${pushX.toFixed(2)}px, ${(-liftY).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
                  backgroundColor: isLensTarget
                    ? "transparent"
                    : dockDark
                      ? "rgba(255,255,255,0.045)"
                      : "rgba(0,0,0,0.03)",
                }}
                className="relative z-10 flex items-center justify-center rounded-xl will-change-transform transition-[transform,color,background-color] duration-150 ease-out"
              >
                {isHovered && (
                  <span
                    style={{ transform: `translateX(-50%) scale(${(1 / scale).toFixed(4)})` }}
                    className={`absolute -top-8 left-1/2 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap pointer-events-none ${
                      dockDark
                        ? "bg-neutral-800 text-white ring-1 ring-white/10"
                        : "bg-neutral-900 text-white"
                    }`}
                  >
                    {item.label}
                  </span>
                )}
                <Icon className="size-[19px] stroke-[1.75]" />
                {isActive && (
                  <span className="absolute -bottom-1.5 w-1 h-1 rounded-full bg-[#d9480f]" />
                )}
              </a>
            );
          })}
        </nav>
      </div>
    </>
  );
}

export default DockPortal;
