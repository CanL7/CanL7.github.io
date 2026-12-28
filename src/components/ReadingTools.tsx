import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

type SizeKey = "sm" | "md" | "lg";

const SIZE_CONFIG: { key: SizeKey; label: string; px: number }[] = [
  { key: "sm", label: "S", px: 15 },
  { key: "md", label: "M", px: 17 },
  { key: "lg", label: "L", px: 19 },
];

function unwrapMarks(root: HTMLElement) {
  const marks = root.querySelectorAll("mark.dawn-find-hit");
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
  });
  root.normalize();
}

function highlightInProse(root: HTMLElement, rawQuery: string): HTMLElement[] {
  unwrapMarks(root);
  const query = rawQuery.trim();
  if (!query) return [];

  const lowerQ = query.toLowerCase();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (
        tag === "SCRIPT" ||
        tag === "STYLE" ||
        tag === "MARK" ||
        tag === "BUTTON" ||
        parent.classList.contains("code-copy-btn")
      ) {
        return NodeFilter.FILTER_REJECT;
      }
      if (!node.nodeValue || !node.nodeValue.toLowerCase().includes(lowerQ)) {
        return NodeFilter.FILTER_SKIP;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const textNodes: Text[] = [];
  let n: Node | null;
  while ((n = walker.nextNode())) {
    textNodes.push(n as Text);
  }

  const hits: HTMLElement[] = [];
  const qLen = query.length;

  for (const textNode of textNodes) {
    const text = textNode.nodeValue ?? "";
    const lowerText = text.toLowerCase();
    let idx = lowerText.indexOf(lowerQ);
    if (idx === -1) continue;

    const frag = document.createDocumentFragment();
    let cursor = 0;

    while (idx !== -1) {
      if (idx > cursor) {
        frag.appendChild(document.createTextNode(text.slice(cursor, idx)));
      }
      const mark = document.createElement("mark");
      mark.className = "dawn-find-hit";
      mark.textContent = text.slice(idx, idx + qLen);
      frag.appendChild(mark);
      hits.push(mark);

      cursor = idx + qLen;
      idx = lowerText.indexOf(lowerQ, cursor);
    }

    if (cursor < text.length) {
      frag.appendChild(document.createTextNode(text.slice(cursor)));
    }
    textNode.parentNode?.replaceChild(frag, textNode);
  }

  return hits;
}

export function ReadingTools({ targetSelector = ".craft-prose" }: { targetSelector?: string }) {
  const [size, setSize] = useState<SizeKey>("md");
  const [screens, setScreens] = useState<string>("1.0");
  const [findOpen, setFindOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [tickPositions, setTickPositions] = useState<number[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const marksRef = useRef<HTMLElement[]>([]);

  const measureScreens = useCallback(() => {
    const root = document.querySelector<HTMLElement>(targetSelector);
    if (!root) return;
    const vh = Math.max(window.innerHeight, 1);
    const ratio = Math.max(0.5, root.scrollHeight / vh);
    setScreens(ratio.toFixed(1));
  }, [targetSelector]);

  const computeTicks = useCallback(() => {
    const marks = marksRef.current;
    if (!marks.length) {
      setTickPositions([]);
      return;
    }
    const docH = Math.max(document.documentElement.scrollHeight, 1);
    const scrollY = window.scrollY;
    const positions = marks.map((m) => {
      const top = m.getBoundingClientRect().top + scrollY;
      return Math.min(99, Math.max(1, (top / docH) * 100));
    });
    setTickPositions(positions);
  }, []);

  // Load saved size preference
  useEffect(() => {
    const saved = localStorage.getItem("canl-prose-size") as SizeKey | null;
    if (saved === "sm" || saved === "md" || saved === "lg") {
      setSize(saved);
    }
  }, []);

  // Apply font size to prose & update screen-count estimate + tick positions
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(targetSelector);
    if (!root) return;
    const cfg = SIZE_CONFIG.find((c) => c.key === size) ?? SIZE_CONFIG[1];
    root.style.fontSize = `${cfg.px}px`;
    localStorage.setItem("canl-prose-size", size);

    const raf = requestAnimationFrame(() => {
      measureScreens();
      computeTicks();
    });
    const timer = window.setTimeout(() => {
      measureScreens();
      computeTicks();
    }, 300);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [size, targetSelector, measureScreens, computeTicks]);

  // Re-measure screens & ticks on resize
  useEffect(() => {
    const onResize = () => {
      measureScreens();
      computeTicks();
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [measureScreens, computeTicks]);

  // Keyboard shortcuts: "/" or Ctrl+Shift+F opens find bar; Escape closes it
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFindOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      } else if (!inEditable && e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setFindOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      } else if (e.key === "Escape" && findOpen) {
        setFindOpen(false);
        setQuery("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [findOpen]);

  // Perform highlighting whenever query changes
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(targetSelector);
    if (!root) return;

    if (!findOpen || !query.trim()) {
      unwrapMarks(root);
      marksRef.current = [];
      setTickPositions([]);
      setActiveIdx(0);
      return;
    }

    const hits = highlightInProse(root, query);
    marksRef.current = hits;
    setActiveIdx(0);

    if (hits.length > 0) {
      hits[0].dataset.current = "true";
      hits[0].scrollIntoView({ behavior: "smooth", block: "center" });
    }
    computeTicks();

    return () => {
      unwrapMarks(root);
    };
  }, [query, findOpen, targetSelector, computeTicks]);

  const jumpTo = (nextIdx: number) => {
    const hits = marksRef.current;
    if (!hits.length) return;
    const wrapped = (nextIdx + hits.length) % hits.length;
    hits.forEach((m, i) => {
      if (i === wrapped) m.dataset.current = "true";
      else delete m.dataset.current;
    });
    setActiveIdx(wrapped);
    hits[wrapped].scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const activeSizeIdx = SIZE_CONFIG.findIndex((c) => c.key === size);
  const totalHits = tickPositions.length;

  return (
    <>
      {/* Inline Compact Reading Bar (Text-Size + Screen Readout + Find Trigger) */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs">
        {/* DawnUI text-size segmented switcher + live screen-length meter */}
        <div className="flex items-center gap-3">
          <div
            role="radiogroup"
            aria-label="正文字号"
            className="relative inline-grid grid-cols-3 p-0.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] ring-1 ring-black/[0.06] dark:ring-white/[0.08]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-full bg-white dark:bg-neutral-700 shadow-xs will-change-transform"
              style={{
                transform: `translate3d(${activeSizeIdx * 100}%, 0, 0)`,
                transition: "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
            />
            {SIZE_CONFIG.map((opt) => {
              const active = opt.key === size;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSize(opt.key)}
                  className={`relative z-10 w-8 h-6 rounded-full font-mono text-[11px] transition-colors cursor-pointer ${
                    active
                      ? "text-[#161614] dark:text-white font-semibold"
                      : "text-[#787872] dark:text-neutral-400 hover:text-[#161614] dark:hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] tabular-nums text-[#8a8a83] dark:text-neutral-500">
            约 <span className="text-[#161614] dark:text-[#ecece9] font-medium">{screens}</span> 屏
          </span>
        </div>

        {/* Find-Bar Trigger Pill */}
        <button
          type="button"
          onClick={() => {
            setFindOpen((prev) => {
              const next = !prev;
              if (next) requestAnimationFrame(() => inputRef.current?.focus());
              else setQuery("");
              return next;
            });
          }}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-mono text-[11px] transition cursor-pointer ${
            findOpen
              ? "bg-[#161614] dark:bg-white text-white dark:text-[#161614]"
              : "bg-black/[0.045] dark:bg-white/[0.07] text-[#6b6b66] dark:text-neutral-300 hover:bg-black/[0.08] dark:hover:bg-white/[0.13]"
          }`}
        >
          <Search className="size-3" />
          <span>页内查找</span>
          <kbd className="hidden sm:inline px-1.5 py-0.2 rounded bg-black/[0.08] dark:bg-white/[0.12] text-[10px] opacity-75">
            /
          </kbd>
        </button>
      </div>

      {/* Floating DawnUI Find-Bar (top-center so it never overlaps sticky right TOC or right tick marks) */}
      {findOpen && (
        <div
          role="search"
          aria-label="页内查找"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              jumpTo(activeIdx + 1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              jumpTo(activeIdx - 1);
            }
          }}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/94 dark:bg-[#1a1f2e]/94 ring-1 ring-black/[0.1] dark:ring-white/[0.14] shadow-[0_18px_42px_-12px_rgba(0,0,0,0.22)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.75)] max-w-[calc(100vw-2rem)]"
        >
          <Search className="size-3.5 text-[#d9480f] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                jumpTo(e.shiftKey ? activeIdx - 1 : activeIdx + 1);
              } else if (e.key === "Escape") {
                setFindOpen(false);
                setQuery("");
              }
            }}
            placeholder="查找关键词 (↑↓ 跳转)..."
            className="w-40 sm:w-52 bg-transparent text-xs text-[#161614] dark:text-[#ecece9] placeholder:text-[#8a8a83] outline-none"
          />

          <span className="font-mono text-[11px] tabular-nums text-[#8a8a83] dark:text-neutral-400 min-w-[3.2rem] text-right">
            {query.trim()
              ? totalHits > 0
                ? `${activeIdx + 1} / ${totalHits}`
                : "0 / 0"
              : ""}
          </span>

          <div className="flex items-center border-l border-black/[0.08] dark:border-white/[0.1] pl-1 ml-0.5">
            <button
              type="button"
              disabled={totalHits === 0}
              onClick={() => jumpTo(activeIdx - 1)}
              aria-label="上一处匹配"
              title="上一处 (↑ / Shift+Enter)"
              className="p-1 rounded-lg text-[#6b6b66] dark:text-neutral-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
            >
              <ChevronUp className="size-3.5" />
            </button>
            <button
              type="button"
              disabled={totalHits === 0}
              onClick={() => jumpTo(activeIdx + 1)}
              aria-label="下一处匹配"
              title="下一处 (↓ / Enter)"
              className="p-1 rounded-lg text-[#6b6b66] dark:text-neutral-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.1] disabled:opacity-30 cursor-pointer"
            >
              <ChevronDown className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFindOpen(false);
                setQuery("");
              }}
              aria-label="关闭查找"
              className="p-1 rounded-lg text-[#6b6b66] dark:text-neutral-300 hover:text-[#d9480f] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Right-Edge Viewport Tick Marks (VS Code / DawnUI find-bar style) */}
      {findOpen && totalHits > 0 && (
        <div
          aria-hidden="true"
          className="fixed right-1 top-16 bottom-16 w-2.5 z-30 pointer-events-none"
        >
          {tickPositions.map((pct, i) => {
            const isCurrent = i === activeIdx;
            return (
              <span
                key={`${i}-${pct.toFixed(1)}`}
                style={{ top: `${pct}%` }}
                className={`absolute right-0 rounded-full transition-all duration-200 ${
                  isCurrent
                    ? "w-2.5 h-[3px] bg-[#d9480f] shadow-[0_0_8px_rgba(217,72,15,0.8)]"
                    : "w-1.5 h-[2px] bg-[#d9480f]/55"
                }`}
              />
            );
          })}
        </div>
      )}
    </>
  );
}

export default ReadingTools;
