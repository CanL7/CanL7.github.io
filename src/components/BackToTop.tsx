import { useEffect, useState } from "react";

interface BackToTopProps {
  dark?: boolean;
}

const RADIUS = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function BackToTop({ dark = false }: BackToTopProps) {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    let raf = 0;

    const measure = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      const isHome = window.location.pathname === "/";
      setProgress(p);
      setVisible(!isHome && scrollY > 320);
    };

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        measure();
      });
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    document.addEventListener("astro:page-load", measure);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("astro:page-load", measure);
    };
  }, []);

  const handleClick = () => {
    if (launching) return;
    setLaunching(true);
    window.dispatchEvent(new CustomEvent("canl:scroll-top"));
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => setLaunching(false), 580);
  };

  const dashOffset = CIRCUMFERENCE * (1 - progress);

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="回到顶部"
      title={`回到顶部 (${Math.round(progress * 100)}%)`}
      className={`fixed right-4 bottom-24 sm:right-7 sm:bottom-6 z-40 w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-xl cursor-pointer select-none transition-all duration-400 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-92 ${
        visible
          ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
          : "opacity-0 translate-y-4 scale-75 pointer-events-none"
      }`}
      style={{
        backgroundColor: dark ? "rgba(22, 26, 38, 0.86)" : "rgba(255, 255, 255, 0.88)",
        border: dark ? "1px solid rgba(255, 255, 255, 0.14)" : "1px solid rgba(0, 0, 0, 0.08)",
        boxShadow: dark
          ? "0 12px 30px -8px rgba(0, 0, 0, 0.72)"
          : "0 10px 26px -8px rgba(0, 0, 0, 0.14)",
        color: dark ? "#f4f2ec" : "#161614",
      }}
    >
      {/* SVG Scroll Progress Ring */}
      <svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
      >
        <circle
          cx="22"
          cy="22"
          r={RADIUS}
          fill="none"
          stroke={dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"}
          strokeWidth="2"
        />
        <circle
          cx="22"
          cy="22"
          r={RADIUS}
          fill="none"
          stroke="#d9480f"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 80ms linear" }}
        />
      </svg>

      {/* Upward-launching arrow */}
      <span className="relative flex items-center justify-center w-5 h-5 overflow-hidden">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`w-4 h-4 ${launching ? "dawn-arrow-launch" : ""}`}
        >
          <path d="M12 19V5" />
          <path d="m6 11 6-6 6 6" />
        </svg>
      </span>
    </button>
  );
}

export default BackToTop;
