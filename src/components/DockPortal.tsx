import { useEffect, useLayoutEffect, useRef, useState } from "react";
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

interface PrismRect {
  left: number;
  width: number;
  height: number;
  opacity: number;
}

function getActiveDockId(pathname: string): DockId {
  if (pathname.startsWith("/posts")) return "writing";
  if (pathname.startsWith("/notes")) return "notes";
  if (pathname.startsWith("/moments")) return "moments";
  if (pathname.startsWith("/about")) return "about";
  return "home";
}

export function DockPortal() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "/"
  );
  const [dark, setDark] = useState(false);
  const [visible, setVisible] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname !== "/" : true
  );
  const [mouseX, setMouseX] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [portal, setPortal] = useState<PortalState | null>(null);
  const [prism, setPrism] = useState<PrismRect>({ left: 0, width: 40, height: 40, opacity: 0 });

  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const portalLock = useRef(false);
  const failsafeTimer = useRef<number | null>(null);

  const activeId = getActiveDockId(pathname);
  const isAboutDark = pathname.startsWith("/about");
  const dockDark = dark || isAboutDark;

  // Measure target icon position for the sliding optical glass prism lens
  const syncPrismLens = () => {
    const nav = navRef.current;
    if (!nav) return;
    const targetId = hoveredId ?? activeId;
    const idx = DOCK_ITEMS.findIndex((i) => i.id === targetId);
    const el = idx >= 0 ? itemRefs.current[idx] : null;
    if (!el) return;
    setPrism({
      left: el.offsetLeft,
      width: el.offsetWidth,
      height: el.offsetHeight,
      opacity: 1,
    });
  };

  useLayoutEffect(() => {
    syncPrismLens();
    const raf = requestAnimationFrame(syncPrismLens);
    return () => cancelAnimationFrame(raf);
  }, [hoveredId, activeId, mouseX, visible]);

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
    const forceDarkSurface = id === "home" || id === "about";
    const bg = forceDarkSurface ? "#090a0c" : isDarkNow ? "#0b0b0c" : "#f7f7f5";
    const fg = forceDarkSurface || isDarkNow ? "#f4f2ec" : "#161614";

    portalLock.current = true;
    setHoveredId(null);
    setMouseX(null);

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
                <span className="absolute left-0 top-0 w-4 h-4 border-l border-t border-white/50" />
                <span className="absolute right-0 top-0 w-4 h-4 border-r border-t border-white/50" />
                <span className="absolute left-0 bottom-0 w-4 h-4 border-l border-b border-white/50" />
                <span className="absolute right-0 bottom-0 w-4 h-4 border-r border-b border-white/50" />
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
                className="absolute w-40 h-40 rounded-full border border-white/25 pointer-events-none"
                style={{
                  opacity: portal.phase === "holding" ? 0.45 : 0,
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

      {/* ================= PERSISTENT PRISM-GLASS MAGNIFICATION DOCK ================= */}
      <div
        className={`fixed bottom-5 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        }`}
      >
        <nav
          ref={navRef}
          aria-label="快捷 Dock"
          onMouseMove={(e) => setMouseX(e.clientX)}
          onMouseLeave={() => {
            setMouseX(null);
            setHoveredId(null);
          }}
          style={{
            backgroundColor: dockDark ? "rgba(20, 20, 24, 0.86)" : "rgba(255, 255, 255, 0.88)",
            border: dockDark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(0, 0, 0, 0.08)",
            boxShadow: dockDark
              ? "0 18px 44px -10px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(255,255,255,0.08)"
              : "0 16px 38px -10px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255,255,255,0.9)",
          }}
          className={`${
            visible ? "pointer-events-auto" : "pointer-events-none"
          } relative inline-flex items-end gap-1.5 px-2.5 py-2 rounded-2xl backdrop-blur-2xl transition-colors duration-300`}
        >
          {/* DawnUI Prism-Dock Sliding Optical Glass Lens */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-0 rounded-xl will-change-transform"
            style={{
              transform: `translate3d(${prism.left}px, 0, 0)`,
              width: `${prism.width}px`,
              height: `${prism.height}px`,
              opacity: prism.opacity,
              transition:
                "transform 280ms cubic-bezier(0.2, 0.78, 0.18, 1), width 180ms cubic-bezier(0.2, 0.78, 0.18, 1), height 180ms cubic-bezier(0.2, 0.78, 0.18, 1), opacity 220ms ease",
              background: dockDark
                ? "linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.08) 55%, rgba(217,72,15,0.12) 100%)"
                : hoveredId && hoveredId !== activeId
                  ? "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(242,240,235,0.75) 65%, rgba(217,72,15,0.08) 100%)"
                  : "linear-gradient(180deg, rgba(28,28,26,0.96) 0%, rgba(22,22,20,0.98) 100%)",
              boxShadow: dockDark
                ? "inset 0 1px 0 rgba(255,255,255,0.36), inset 0 -1px 0 rgba(217,72,15,0.25), 0 6px 18px -6px rgba(0,0,0,0.6)"
                : hoveredId && hoveredId !== activeId
                  ? "inset 0 1px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(217,72,15,0.2), 0 6px 16px -6px rgba(0,0,0,0.14), 0 0 0 1px rgba(0,0,0,0.06)"
                  : "inset 0 1px 0 rgba(255,255,255,0.22), 0 6px 16px -6px rgba(0,0,0,0.32)",
            }}
          />

          {DOCK_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            const isLensTarget = (hoveredId ?? activeId) === item.id;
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
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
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
                  width: `${size}px`,
                  height: `${size}px`,
                  color: iconColor,
                  backgroundColor: isLensTarget
                    ? "transparent"
                    : dockDark
                      ? "rgba(255,255,255,0.04)"
                      : "rgba(0,0,0,0.025)",
                }}
                className="relative z-10 flex items-center justify-center rounded-xl transition-[width,height,color,transform] duration-150 ease-out active:scale-92"
              >
                {hoveredId === item.id && (
                  <span
                    className={`absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap pointer-events-none ${
                      dockDark
                        ? "bg-neutral-800 text-white ring-1 ring-white/10"
                        : "bg-neutral-900 text-white"
                    }`}
                  >
                    {item.label}
                  </span>
                )}
                <Icon className="size-[44%] stroke-[1.75]" />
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
