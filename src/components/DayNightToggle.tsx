import { useEffect, useState } from "react";

interface DayNightToggleProps {
  onChange?: (dark: boolean) => void;
  className?: string;
}

export function DayNightToggle({ onChange, className = "" }: DayNightToggleProps) {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      const isDark = document.documentElement.classList.contains("dark");
      setDark(isDark);
    };
    sync();
    setMounted(true);

    const onThemeEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ dark?: boolean }>).detail;
      if (typeof detail?.dark === "boolean") {
        setDark(detail.dark);
      } else {
        sync();
      }
    };

    window.addEventListener("canl:theme-change", onThemeEvent);
    document.addEventListener("astro:after-swap", sync);
    document.addEventListener("astro:page-load", sync);
    return () => {
      window.removeEventListener("canl:theme-change", onThemeEvent);
      document.removeEventListener("astro:after-swap", sync);
      document.removeEventListener("astro:page-load", sync);
    };
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    const now = new Date();
    const h = now.getHours();
    const isNight = h >= 21 || h < 9;
    const d = new Date(now);
    if (h < 9) d.setDate(d.getDate() - 1);
    const periodKey = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}-${isNight ? "night" : "day"}`;
    localStorage.setItem("canl-theme", next ? "dark" : "light");
    localStorage.setItem("canl-theme-period", periodKey);
    window.dispatchEvent(new CustomEvent("canl:theme-change", { detail: { dark: next } }));
    onChange?.(next);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "切换到亮色模式" : "切换到暗色模式"}
      title={dark ? "切换到亮色模式" : "切换到暗色模式"}
      onClick={toggle}
      className={`group relative inline-flex items-center w-[54px] h-[28px] rounded-full p-[3px] cursor-pointer select-none overflow-hidden transition-[background-color,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${className}`}
      style={{
        backgroundColor: dark ? "#16171d" : "#ebe9e2",
        border: dark ? "1px solid rgba(255,255,255,0.14)" : "1px solid rgba(0,0,0,0.09)",
        boxShadow: dark
          ? "inset 0 2px 6px rgba(0,0,0,0.65)"
          : "inset 0 1px 3px rgba(0,0,0,0.08)",
      }}
    >
      {/* Night sky twinkling stars */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-400"
        style={{ opacity: dark ? 1 : 0 }}
      >
        <span
          className="absolute left-[10px] top-[7px] w-[2px] h-[2px] rounded-full bg-[#f4f2ec] dawn-twinkle"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="absolute left-[18px] top-[15px] w-[2.5px] h-[2.5px] rounded-full bg-[#ff9c73] dawn-twinkle"
          style={{ animationDelay: "420ms" }}
        />
        <span
          className="absolute left-[12px] top-[19px] w-[1.5px] h-[1.5px] rounded-full bg-white/75 dawn-twinkle"
          style={{ animationDelay: "860ms" }}
        />
      </span>

      {/* Subtle warm dawn horizon glow in day mode */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[8px] top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full transition-opacity duration-400"
        style={{
          opacity: dark ? 0 : 0.45,
          background: "radial-gradient(circle, rgba(217,72,15,0.45) 0%, transparent 72%)",
        }}
      />

      {/* Sliding celestial thumb: Sun -> Eclipsed Crescent Moon */}
      <span
        aria-hidden="true"
        className="relative flex items-center justify-center w-[20px] h-[20px] rounded-full will-change-transform"
        style={{
          transform: `translate3d(${dark ? 26 : 0}px, 0, 0)`,
          transition: mounted
            ? "transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 380ms ease, box-shadow 380ms ease"
            : "none",
          backgroundColor: dark ? "#f4f2ec" : "#d9480f",
          boxShadow: dark
            ? "0 0 10px rgba(244,242,236,0.35)"
            : "0 2px 6px rgba(217,72,15,0.38)",
        }}
      >
        {/* Sun rays (scale out cleanly on eclipse) */}
        <svg
          viewBox="0 0 24 24"
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{
            transform: dark ? "scale(0.35) rotate(-45deg)" : "scale(1) rotate(0deg)",
            opacity: dark ? 0 : 0.9,
            transition: mounted
              ? "transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 260ms ease"
              : "none",
          }}
        >
          <circle cx="12" cy="12" r="4.5" fill="#fff7ed" />
        </svg>

        {/* Eclipse shadow disc sliding in to carve a sharp crescent moon */}
        <span
          className="absolute w-[16px] h-[16px] rounded-full"
          style={{
            backgroundColor: "#16171d",
            transform: dark
              ? "translate3d(-5px, -3px, 0) scale(1)"
              : "translate3d(-14px, -10px, 0) scale(0.2)",
            opacity: dark ? 1 : 0,
            transition: mounted
              ? "transform 480ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 260ms ease"
              : "none",
          }}
        />
      </span>
    </button>
  );
}

export default DayNightToggle;
