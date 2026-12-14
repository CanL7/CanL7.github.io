import { useEffect, useState } from "react";
import { GlassTabs, type GlassTabOption } from "@/components/liquid-glass";

type NavKey = "home" | "posts" | "notes" | "moments" | "about";

const NAV_ROUTES: Record<NavKey, string> = {
  home: "/",
  posts: "/posts",
  notes: "/notes",
  moments: "/moments",
  about: "/about",
};

const NAV_OPTIONS: readonly GlassTabOption<NavKey>[] = [
  { value: "home", label: "概览" },
  { value: "posts", label: "文章" },
  { value: "notes", label: "笔记" },
  { value: "moments", label: "碎碎念" },
  { value: "about", label: "关于" },
];

function resolveActiveKey(pathname: string): NavKey {
  if (pathname.startsWith("/posts")) return "posts";
  if (pathname.startsWith("/notes")) return "notes";
  if (pathname.startsWith("/moments")) return "moments";
  if (pathname.startsWith("/about")) return "about";
  return "home";
}

export function FloatingDock({ currentPath }: { currentPath: string }) {
  const [active, setActive] = useState<NavKey>(() => resolveActiveKey(currentPath));
  const [onDark, setOnDark] = useState(false);

  useEffect(() => {
    const checkContrast = () => {
      const darkSections = document.querySelectorAll<HTMLElement>('[data-surface="dark"]');
      const midY = 44;
      let over = false;
      darkSections.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= midY && rect.bottom >= midY) over = true;
      });
      setOnDark(over);
    };
    checkContrast();
    window.addEventListener("scroll", checkContrast, { passive: true });
    window.addEventListener("resize", checkContrast);
    return () => {
      window.removeEventListener("scroll", checkContrast);
      window.removeEventListener("resize", checkContrast);
    };
  }, []);

  const handleChange = (next: NavKey) => {
    setActive(next);
    const target = NAV_ROUTES[next];
    if (window.location.pathname !== target) {
      // Allow the real WebGL2 GlassLens to visibly travel before navigation
      setTimeout(() => {
        window.location.href = target;
      }, 240);
    }
  };

  return (
    <div className="fixed top-4 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
      <div
        className={`pointer-events-auto rounded-full p-1 transition-all duration-300 backdrop-blur-2xl ${
          onDark
            ? "dark bg-neutral-900/70 shadow-[0_12px_36px_-8px_rgba(0,0,0,0.65)] ring-1 ring-white/15"
            : "bg-white/75 shadow-[0_10px_32px_-8px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.07]"
        }`}
      >
        <GlassTabs
          aria-label="主导航"
          size="md"
          value={active}
          onValueChange={handleChange}
          options={NAV_OPTIONS}
          className="bg-transparent dark:bg-transparent"
          highlightClassName={onDark ? "bg-white/20" : "bg-white shadow-xs"}
        />
      </div>
    </div>
  );
}

export default FloatingDock;
