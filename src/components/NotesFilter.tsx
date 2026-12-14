import { useMemo, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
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

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = notes.filter((n) => {
      const matchGroup = group === "全部" || n.group === group;
      const matchQuery =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q));
      return matchGroup && matchQuery;
    });

    const map = new Map<string, NoteSummary[]>();
    for (const item of list) {
      const arr = map.get(item.group) ?? [];
      arr.push(item);
      map.set(item.group, arr);
    }
    return Array.from(map.entries());
  }, [notes, group, query]);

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

        <label className="relative flex items-center w-full lg:w-72">
          <Search className="size-4 text-[#8a8a83] absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="检索 Spring / Redis / MySQL..."
            className="w-full pl-9 pr-4 py-2 rounded-full bg-white dark:bg-white/[0.06] text-sm text-[#161614] dark:text-[#ecece9] placeholder:text-[#8a8a83] dark:placeholder:text-neutral-500 ring-1 ring-black/[0.08] dark:ring-white/[0.1] focus:ring-2 focus:ring-[#d9480f] outline-none transition"
          />
        </label>
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-[24px] bg-white dark:bg-white/[0.03] ring-1 ring-black/[0.06] dark:ring-white/[0.08] p-14 text-center text-sm text-[#787872] dark:text-neutral-500">
          没有找到匹配的笔记。
        </div>
      ) : (
        <div className="space-y-10">
          {grouped.map(([groupName, items]) => (
            <section key={groupName} className="space-y-3">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-black/[0.08] dark:border-white/[0.08]">
                <h2 className="font-mono text-xs tracking-[0.16em] uppercase text-[#787872] dark:text-neutral-400">
                  {groupName}
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#9a9a92] dark:text-neutral-500">
                  {String(items.length).padStart(2, "0")} DOCS
                </span>
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {items.map((item) => {
                  runningIndex += 1;
                  return (
                    <a
                      key={item.slug}
                      href={`/notes/${item.slug}`}
                      className="group py-4 sm:py-5 -mx-3 px-3 rounded-xl flex flex-wrap items-center justify-between gap-3 hover:bg-white dark:hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="flex items-baseline gap-4 min-w-0">
                        <span className="font-mono text-xs tabular-nums text-[#9a9a92] dark:text-neutral-600 shrink-0">
                          {String(runningIndex).padStart(2, "0")}
                        </span>
                        <span className="font-display text-base sm:text-lg font-medium text-[#161614] dark:text-[#ecece9] group-hover:translate-x-0.5 transition-transform truncate">
                          {item.title}
                        </span>
                        <div className="hidden sm:flex items-center gap-1.5">
                          {item.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] text-[11px] font-mono text-[#6b6b66] dark:text-neutral-400 shrink-0"
                            >
                              {tag}
                            </span>
                          ))}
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
          ))}
        </div>
      )}
    </div>
  );
}

export default NotesFilter;
