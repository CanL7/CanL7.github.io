import { useEffect, useLayoutEffect, useRef, useState } from "react";

export interface TocHeading {
  depth: number;
  slug: string;
  text: string;
}

export function TocFollow({ headings }: { headings: TocHeading[] }) {
  const [activeSlug, setActiveSlug] = useState<string>(headings[0]?.slug ?? "");
  const [indicator, setIndicator] = useState<{ top: number; height: number; opacity: number }>({
    top: 0,
    height: 18,
    opacity: 0,
  });

  const listRef = useRef<HTMLUListElement | null>(null);
  const linkRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());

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
    if (activeSlug) syncIndicator(activeSlug);
  }, [activeSlug, headings]);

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

      // If scrolled all the way to bottom, lock onto the last heading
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

  // Keep active link visible inside scrollable TOC panel on long notes
  useEffect(() => {
    const el = linkRefs.current.get(activeSlug);
    if (!el) return;
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeSlug]);

  if (!headings.length) return null;

  const activeIndex = Math.max(
    0,
    headings.findIndex((h) => h.slug === activeSlug)
  );

  return (
    <aside className="hidden lg:block lg:col-span-4 sticky top-24">
      <div className="craft-scroll rounded-[22px] bg-white dark:bg-white/[0.035] ring-1 ring-black/[0.06] dark:ring-white/[0.08] p-6 space-y-3.5 max-h-[72vh] overflow-y-auto">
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
                style={{ paddingLeft: `${Math.max(0, h.depth - 1) * 12}px` }}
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
    </aside>
  );
}

export default TocFollow;
