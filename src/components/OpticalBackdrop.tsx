import { useEffect, useRef } from "react";

/**
 * Apple-studio inspired procedural caustic light field on dark obsidian.
 * Provides real luminous color bands & contrast behind WebGL2 Liquid Glass
 * so refraction, rim bending, and specular highlights actually shine.
 */
export function OpticalBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let pointerX = 0.62;
    let pointerY = 0.45;
    let targetX = 0.62;
    let targetY = 0.45;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMove = (e: PointerEvent) => {
      if (w <= 0 || h <= 0) return;
      targetX = e.clientX / w;
      targetY = e.clientY / h;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });

    const drawRibbon = (
      t: number,
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      angle: number,
      colorInner: string,
      colorMid: string
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, colorInner);
      g.addColorStop(0.42, colorMid);
      g.addColorStop(1, "rgba(6, 7, 10, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const start = performance.now();
    const frame = (now: number) => {
      const t = (now - start) * 0.00035;
      pointerX += (targetX - pointerX) * 0.035;
      pointerY += (targetY - pointerY) * 0.035;

      // Deep studio obsidian
      ctx.fillStyle = "#06070a";
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "screen";

      // Primary luminous sapphire-ice optical arc (passes right behind the right-side GlassCard)
      drawRibbon(
        t,
        w * (0.64 + Math.sin(t * 1.1) * 0.06 + (pointerX - 0.5) * 0.08),
        h * (0.44 + Math.cos(t * 0.8) * 0.07 + (pointerY - 0.5) * 0.06),
        Math.max(w, h) * 0.44,
        Math.max(w, h) * 0.22,
        -0.42 + Math.sin(t * 0.5) * 0.08,
        "rgba(96, 175, 255, 0.52)",
        "rgba(24, 118, 224, 0.24)"
      );

      // Warm champagne specular highlight (creates realistic Apple-style warm/cool chromatic balance)
      drawRibbon(
        t,
        w * (0.78 + Math.cos(t * 0.9) * 0.05),
        h * (0.68 + Math.sin(t * 1.2) * 0.06),
        Math.max(w, h) * 0.34,
        Math.max(w, h) * 0.16,
        -0.25 + Math.cos(t * 0.6) * 0.06,
        "rgba(255, 214, 153, 0.36)",
        "rgba(217, 130, 43, 0.14)"
      );

      // Crisp silver-white caustic core under top dock & center
      drawRibbon(
        t,
        w * (0.46 + Math.sin(t * 0.7) * 0.08),
        h * (0.18 + Math.cos(t * 0.9) * 0.05),
        Math.max(w, h) * 0.32,
        Math.max(w, h) * 0.12,
        0.18,
        "rgba(226, 236, 250, 0.26)",
        "rgba(148, 178, 218, 0.08)"
      );

      // Subtle architectural caustic lines for sharp glass-edge bending
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const yBase = h * (0.24 + i * 0.17);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 48) {
          const wave =
            Math.sin(x * 0.0032 + t * (1.8 + i * 0.3) + i * 1.4) * 34 +
            Math.cos(x * 0.0018 - t * 1.1) * 18;
          if (x === 0) ctx.moveTo(x, yBase + wave);
          else ctx.lineTo(x, yBase + wave);
        }
        ctx.stroke();
      }

      ctx.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

export default OpticalBackdrop;
