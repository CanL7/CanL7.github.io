import { useEffect, useLayoutEffect, useRef, useState } from "react";

export interface TocHeading {
  depth: number;
  slug: string;
  text: string;
}

export function TocFollow({ headings }: { headings: TocHeading[] }) {
  const [activeSlug, setActiveSlug] = useState<string>(headings[0]?.slug ?? "");
  const [expanded, setExpanded] = useState(false);
  const [indicator, setIndicator] = useState<{ top: number; height: number; opacity: number }>({
    top: 0,
    height: 18,
    opacity: 0,
  });

  const listRef = useRef<HTMLUListElement | null>(null);
  const linkRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const closeTimerRef = useRef<number | null>(null);

  const openPanel = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setExpanded(true);
  };

  const scheduleClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setExpanded(false);
    }, 160);
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  // Sync elastic sliding indicator geometry with the active heading link
  const syncIndicator = (slug: string) => {
    const el = linkRefs.current.get(slug);
    const list = listRef.current;
    if (!el || !list) return;
    setIndicator({
      top: el.offsetTop + 4,
      height: Math.max(14, el.offsetHeight - 8),
      opacity: 1,
    });
  };

  useLayoutEffect(() => {
    if (activeSlug && expanded) {
      syncIndicator(activeSlug);
      const raf = requestAnimationFrame(() => syncIndicator(activeSlug));
      return () => cancelAnimationFrame(raf);
    }
  }, [activeSlug, expanded, headings]);

  useEffect(() => {
    if (!headings.length) return;
    let raf = 0;

    const updateActive = () => {
      const threshold = 136;
      let current = headings[0].slug;

      for (const h of headings) {
        const el = document.getElementById(h.slug);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= threshold) {
          current = h.slug;
        } else {
          break;
        }
      }

      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24
      ) {
        current = headings[headings.length - 1].slug;
      }

      setActiveSlug((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        updateActive();
      });
    };

    updateActive();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [headings]);

  // Keep active link visible inside scrollable TOC panel when expanded
  useEffect(() => {
    if (!expanded) return;
    const el = linkRefs.current.get(activeSlug);
    if (!el) return;
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeSlug, expanded]);

  if (!headings.length) return null;

  const activeIndex = Math.max(
    0,
    headings.findIndex((h) => h.slug === activeSlug)
  );

  // Sample up to 24 ticks for the compact right-edge indicator rail so very long notes stay sleek
  const maxRailTicks = 24;
  const railStep = Math.max(1, Math.ceil(headings.length / maxRailTicks));
  const railHeadings = headings.filter((_, idx) => idx % railStep === 0 || idx === activeIndex);

  return (
    <aside
      aria-label="目录导航"
      onMouseEnter={openPanel}
      onMouseLeave={scheduleClose}
      onFocus={openPanel}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          scheduleClose();
        }
      }}
      className="hidden lg:flex fixed right-4 xl:right-6 top-1/2 -translate-y-1/2 z-30 items-center justify-end"
    >
      {/* Collapsed Mini-Rail Trigger hugging the right viewport edge */}
      <button
        type="button"
        aria-label="展开目录"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className={`flex flex-col items-end gap-1.5 py-3 px-2.5 rounded-2xl backdrop-blur-md transition-all duration-250 cursor-pointer ${
          expanded
            ? "opacity-0 scale-90 pointer-events-none"
            : "opacity-100 scale-100 bg-white/70 dark:bg-[#1a1f2e]/72 ring-1 ring-black/[0.06] dark:ring-white/[0.08] hover:ring-[#d9480f]/40 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.16)]"
        }`}
      >
        {railHeadings.map((h) => {
          const isActive = h.slug === activeSlug;
          const widthClass = isActive
            ? "w-5 bg-[#d9480f]"
            : h.depth === 1
              ? "w-3.5 bg-black/30 dark:bg-white/35"
              : h.depth === 2
                ? "w-2.5 bg-black/20 dark:bg-white/22"
                : "w-1.5 bg-black/14 dark:bg-white/15";
          return (
            <span
              key={h.slug}
              className={`block h-[2px] rounded-full transition-all duration-300 ${widthClass}`}
            />
          );
        })}
      </button>

      {/* Hover/Focus Expanded Floating TOC Card anchored to the right edge */}
      <div
        className={`absolute right-0 top-1/2 -translate-y-1/2 w-[268px] rounded-[22px] backdrop-blur-2xl bg-white/95 dark:bg-[#131418]/94 ring-1 ring-black/[0.08] dark:ring-white/[0.12] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.22)] dark:shadow-[0_24px_60px_-18px_rgba(0,0,0,0.82)] origin-right transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          expanded
            ? "opacity-100 translate-x-0 scale-100 pointer-events-auto"
            : "opacity-0 translate-x-3 scale-95 pointer-events-none"
        }`}
      >
        <div className="craft-scroll p-5 space-y-3 max-h-[68vh] overflow-y-auto">
          <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.16em] uppercase text-[#8a8a83] dark:text-neutral-500">
            <span>ON THIS PAGE</span>
            <span className="tabular-nums text-[10px]">
              {String(activeIndex + 1).padStart(2, "0")} / {String(headings.length).padStart(2, "0")}
            </span>
          </div>

          <ul
            ref={listRef}
            className="relative pl-3.5 border-l border-black/[0.08] dark:border-white/[0.09] space-y-1 text-xs"
          >
            {/* DawnUI contents-follow continuous spring rail cursor */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-[1.5px] top-0 w-[2.5px] rounded-full bg-[#d9480f] will-change-transform"
              style={{
                transform: `translate3d(0, ${indicator.top}px, 0)`,
                height: `${indicator.height}px`,
                opacity: indicator.opacity,
                transition:
                  "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1), height 240ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 200ms ease",
                boxShadow: "0 0 10px rgba(217, 72, 15, 0.45)",
              }}
            />

            {headings.map((h) => {
              const active = h.slug === activeSlug;
              return (
                <li
                  key={h.slug}
                  style={{ paddingLeft: `${Math.max(0, h.depth - 1) * 11}px` }}
                >
                  <a
                    href={`#${h.slug}`}
                    ref={(node) => {
                      if (node) linkRefs.current.set(h.slug, node);
                      else linkRefs.current.delete(h.slug);
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      const target = document.getElementById(h.slug);
                      if (target) {
                        target.scrollIntoView({ behavior: "smooth", block: "start" });
                        setActiveSlug(h.slug);
                        history.replaceState(null, "", `#${h.slug}`);
                      }
                    }}
                    className={`block py-1 truncate transition-colors duration-200 ${
                      active
                        ? "text-[#d9480f] font-semibold"
                        : "text-[#787872] dark:text-neutral-400 hover:text-[#161614] dark:hover:text-white"
                    }`}
                  >
                    {h.text}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </aside>
  );
}

export default TocFollow;
