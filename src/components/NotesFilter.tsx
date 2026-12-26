import { useMemo, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { GlassTabs, type GlassTabOption } from "@/components/liquid-glass";

export interface NoteSummary {
  slug: string;
  title: string;
  description: string;
  group: string;
  tags: string[];
  date: string;
}

const GROUP_ORDER = [
  "全部",
  "JavaWeb 与 SSM",
  "数据库与缓存",
  "Java 核心基础",
  "JavaSE 早期笔记",
];

function matchesQuery(item: NoteSummary, q: string): boolean {
  if (!q) return true;
  return (
    item.title.toLowerCase().includes(q) ||
    item.description.toLowerCase().includes(q) ||
    item.group.toLowerCase().includes(q) ||
    item.tags.some((t) => t.toLowerCase().includes(q))
  );
}

export function NotesFilter({ notes }: { notes: NoteSummary[] }) {
  const [group, setGroup] = useState<string>("全部");
  const [query, setQuery] = useState("");

  const options = useMemo<GlassTabOption<string>[]>(() => {
    const existing = new Set(notes.map((n) => n.group));
    const ordered = GROUP_ORDER.filter((g) => g === "全部" || existing.has(g));
    existing.forEach((g) => {
      if (!ordered.includes(g)) ordered.push(g);
    });
    return ordered.map((g) => ({
      value: g,
      label: g === "全部" ? `全部 (${notes.length})` : g,
    }));
  }, [notes]);

  const q = query.trim().toLowerCase();
  const isSearching = q.length > 0;

  const { grouped, matchedCount, totalInGroup } = useMemo(() => {
    const scoped = notes.filter((n) => group === "全部" || n.group === group);
    let hits = 0;

    const map = new Map<string, { item: NoteSummary; matched: boolean }[]>();
    for (const item of scoped) {
      const matched = matchesQuery(item, q);
      if (matched) hits += 1;
      const arr = map.get(item.group) ?? [];
      arr.push({ item, matched });
      map.set(item.group, arr);
    }

    // Rack-focus ordering: matched items glide to the top of their group,
    // and groups with matches pull ahead of completely out-of-focus groups.
    const entries = Array.from(map.entries()).map(([groupName, rows]) => {
      const sortedRows = isSearching
        ? [...rows].sort((a, b) => Number(b.matched) - Number(a.matched))
        : rows;
      const groupHits = sortedRows.filter((r) => r.matched).length;
      return { groupName, rows: sortedRows, groupHits };
    });

    if (isSearching) {
      entries.sort((a, b) => {
        if ((b.groupHits > 0) !== (a.groupHits > 0)) {
          return Number(b.groupHits > 0) - Number(a.groupHits > 0);
        }
        return b.groupHits - a.groupHits;
      });
    }

    return { grouped: entries, matchedCount: hits, totalInGroup: scoped.length };
  }, [notes, group, q, isSearching]);

  let runningIndex = 0;

  return (
    <div className="space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="overflow-x-auto pb-1">
          <GlassTabs
            aria-label="笔记分组筛选"
            size="sm"
            value={group}
            onValueChange={setGroup}
            options={options}
            highlightClassName="bg-white dark:bg-neutral-700 shadow-xs"
          />
        </div>

        <div className="flex items-center gap-3 w-full lg:w-auto">
          {isSearching && (
            <span className="shrink-0 font-mono text-xs tabular-nums text-[#d9480f]">
              {matchedCount} / {totalInGroup}
            </span>
          )}
          <label className="relative flex items-center w-full lg:w-72">
            <Search
              className={`size-4 absolute left-3.5 pointer-events-none transition-colors ${
                isSearching ? "text-[#d9480f]" : "text-[#8a8a83]"
              }`}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索 Spring / Redis / MySQL..."
              className="w-full pl-9 pr-9 py-2 rounded-full bg-white dark:bg-white/[0.06] text-sm text-[#161614] dark:text-[#ecece9] placeholder:text-[#8a8a83] dark:placeholder:text-neutral-500 ring-1 ring-black/[0.08] dark:ring-white/[0.1] focus:ring-2 focus:ring-[#d9480f] outline-none transition"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="清空检索"
                className="absolute right-2.5 p-1 rounded-full text-[#8a8a83] hover:text-[#161614] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.1] transition cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </label>
        </div>
      </div>

      {isSearching && matchedCount === 0 && (
        <div className="rounded-2xl bg-white/70 dark:bg-white/[0.03] ring-1 ring-black/[0.06] dark:ring-white/[0.08] px-5 py-4 flex items-center justify-between text-xs font-mono text-[#787872] dark:text-neutral-400">
          <span>未命中 “{query.trim()}” — 以下笔记已失焦</span>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-[#d9480f] hover:underline cursor-pointer"
          >
            恢复对焦
          </button>
        </div>
      )}

      <div className="space-y-10">
        {grouped.map(({ groupName, rows, groupHits }) => {
          const groupBlurred = isSearching && groupHits === 0;
          return (
            <section
              key={groupName}
              className="space-y-3 transition-opacity duration-400 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ opacity: groupBlurred ? 0.55 : 1 }}
            >
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-black/[0.08] dark:border-white/[0.08]">
                <h2 className="font-mono text-xs tracking-[0.16em] uppercase text-[#787872] dark:text-neutral-400">
                  {groupName}
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#9a9a92] dark:text-neutral-500">
                  {isSearching
                    ? `${String(groupHits).padStart(2, "0")} / ${String(rows.length).padStart(2, "0")}`
                    : `${String(rows.length).padStart(2, "0")} DOCS`}
                </span>
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {rows.map(({ item, matched }) => {
                  runningIndex += 1;
                  const defocused = isSearching && !matched;
                  const focusedMatch = isSearching && matched;
                  return (
                    <a
                      key={item.slug}
                      href={`/notes/${item.slug}`}
                      data-rack-state={defocused ? "defocused" : focusedMatch ? "focused" : "idle"}
                      className={`group relative py-4 sm:py-5 -mx-3 px-3 rounded-xl flex flex-wrap items-center justify-between gap-3 transition-[opacity,filter,transform,background-color,box-shadow] duration-400 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
                        focusedMatch
                          ? "bg-white dark:bg-white/[0.05] shadow-[0_8px_24px_-14px_rgba(217,72,15,0.28)] ring-1 ring-[#d9480f]/25 my-1"
                          : defocused
                            ? "opacity-35 blur-[2.6px] scale-[0.988] hover:opacity-80 hover:blur-0 hover:scale-100"
                            : "hover:bg-white dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      {focusedMatch && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-[#d9480f]"
                        />
                      )}

                      <div className="flex items-baseline gap-4 min-w-0">
                        <span
                          className={`font-mono text-xs tabular-nums shrink-0 ${
                            focusedMatch
                              ? "text-[#d9480f] font-semibold"
                              : "text-[#9a9a92] dark:text-neutral-600"
                          }`}
                        >
                          {String(runningIndex).padStart(2, "0")}
                        </span>
                        <span className="font-display text-base sm:text-lg font-medium text-[#161614] dark:text-[#ecece9] group-hover:translate-x-0.5 transition-transform truncate">
                          {item.title}
                        </span>
                        <div className="hidden sm:flex items-center gap-1.5">
                          {item.tags.slice(0, 3).map((tag) => {
                            const tagHit = isSearching && tag.toLowerCase().includes(q);
                            return (
                              <span
                                key={tag}
                                className={`px-2 py-0.5 rounded-full text-[11px] font-mono shrink-0 transition-colors ${
                                  tagHit
                                    ? "bg-[#d9480f]/14 text-[#d9480f] font-medium"
                                    : "bg-black/[0.045] dark:bg-white/[0.07] text-[#6b6b66] dark:text-neutral-400"
                                }`}
                              >
                                {tag}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-xs tabular-nums text-[#8a8a83] dark:text-neutral-500">
                          {item.date}
                        </span>
                        <ArrowUpRight className="size-4 text-[#9a9a92] group-hover:text-[#d9480f] transition-colors" />
                      </div>
                    </a>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default NotesFilter;
