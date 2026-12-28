import { useCallback, useEffect, useRef, useState } from "react";
import { navigate } from "astro:transitions/client";
import { DayNightToggle } from "@/components/DayNightToggle";

// ================= TRUE 3D → 2D ORBITING ARCHITECTURAL CAMERA ENGINE =================
// World coordinates:
//   +x : along desk / back wall (left -> right)
//   +y : forward from back wall toward viewer
//   +z : vertical up from floor
//
// At t = 0 (Scene 1 — 30° Isometric Room):
//   yaw = 45°, pitch = 35.264° (exact 30° isometric), scale = 73.2, lookAt = (3.1, 3.1, 1.85), origin = (580, 385)
// At t = 1 (Scene 2 — 0° Front Elevation POV Desk):
//   yaw = 0°,  pitch = 7° (seated eye-level),        scale = 185.2, lookAt = (3.265, 0.52, 2.24), origin = (580, 367)

const VB_W = 1160;
const VB_H = 720;

type Pt3 = [number, number, number];
type Pt2 = [number, number];

interface Cam {
  cosY: number;
  sinY: number;
  cosP: number;
  sinP: number;
  scale: number;
  cx: number;
  cy: number;
  cz: number;
  ox: number;
  oy: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

// Aviation trapezoid velocity profile: slow gentle takeoff (v0 = 0) -> constant calm circular cruise -> smooth glide-in!
function easeTakeoffCruiseGlide(t: number): number {
  const x = clamp(t, 0, 1);
  const a = 0.3;  // first 30% (~560ms): gentle acceleration from 0 speed off the desk
  const b = 0.82; // middle 52%: 100% steady calm cruising speed around the clockwise loop
  const v = 1 / (0.5 * (1 + b - a)); // normalized cruise speed
  if (x <= a) return 0.5 * (v / a) * x * x;
  if (x <= b) return 0.5 * v * a + v * (x - a);
  const u = 1 - x;
  return 1 - 0.5 * (v / (1 - b)) * u * u;
}

function cubicBezier(p0: Pt2, p1: Pt2, p2: Pt2, p3: Pt2, t: number): Pt2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
  ];
}

function getCamera(orbitT: number): Cam {
  // Yaw smoothly turns oblique room straight to 0° front; pitch drops from 35.26° isometric to 7° seated level
  const yawRad = ((1 - orbitT) * 45 * Math.PI) / 180;
  const pitchRad = (lerp(35.264, 7, orbitT) * Math.PI) / 180;
  return {
    cosY: Math.cos(yawRad),
    sinY: Math.sin(yawRad),
    cosP: Math.cos(pitchRad),
    sinP: Math.sin(pitchRad),
    scale: lerp(73.2, 185.2, orbitT),
    cx: lerp(3.1, 3.265, orbitT),
    cy: lerp(3.1, 0.52, orbitT),
    cz: lerp(1.85, 2.24, orbitT),
    ox: 580,
    oy: lerp(385, 367, orbitT),
  };
}

function project(x: number, y: number, z: number, cam: Cam): Pt2 {
  const rx = x - cam.cx;
  const ry = y - cam.cy;
  const rz = z - cam.cz;
  const u = rx * cam.cosY - ry * cam.sinY;
  const d = rx * cam.sinY + ry * cam.cosY;
  const v = rz * cam.cosP - d * cam.sinP;
  return [cam.ox + u * cam.scale, cam.oy - v * cam.scale];
}

function polyPts(coords: Pt3[], cam: Cam): string {
  return coords
    .map(([x, y, z]) => {
      const [px, py] = project(x, y, z, cam);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(" ");
}

function screenToWorldPlane(px: number, py: number, z: number, cam: Cam): [number, number] {
  const u = (px - cam.ox) / cam.scale;
  const v = (cam.oy - py) / cam.scale;
  const d = ((z - cam.cz) * cam.cosP - v) / Math.max(0.05, cam.sinP);
  const rx = u * cam.cosY + d * cam.sinY;
  const ry = -u * cam.sinY + d * cam.cosY;
  return [cam.cx + rx, cam.cy + ry];
}

// Reusable dynamic 3D Box projected with live orbiting camera (faces flatten smoothly as yaw -> 0°, pitch -> 7°!)
function Box3D({
  cam,
  x,
  y,
  z,
  dx,
  dy,
  dz,
  top,
  front,
  right,
  stroke,
  strokeWidth = 1.8,
  hatchFront = false,
  hatchRight = false,
}: {
  cam: Cam;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  top: string;
  front: string;
  right: string;
  stroke: string;
  strokeWidth?: number;
  hatchFront?: boolean;
  hatchRight?: boolean;
}) {
  const topPoly = polyPts(
    [
      [x, y, z + dz],
      [x + dx, y, z + dz],
      [x + dx, y + dy, z + dz],
      [x, y + dy, z + dz],
    ],
    cam
  );
  const frontPoly = polyPts(
    [
      [x, y + dy, z],
      [x + dx, y + dy, z],
      [x + dx, y + dy, z + dz],
      [x, y + dy, z + dz],
    ],
    cam
  );
  const showRight = cam.sinY > 0.015;
  const rightPoly = showRight
    ? polyPts(
        [
          [x + dx, y, z],
          [x + dx, y + dy, z],
          [x + dx, y + dy, z + dz],
          [x + dx, y, z + dz],
        ],
        cam
      )
    : "";

  return (
    <g>
      {showRight && (
        <>
          <polygon points={rightPoly} fill={right} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
          {hatchRight && <polygon points={rightPoly} fill="url(#iso-hatch-dense)" stroke="none" />}
        </>
      )}
      <polygon points={frontPoly} fill={front} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
      {hatchFront && <polygon points={frontPoly} fill="url(#iso-hatch)" stroke="none" />}
      <polygon points={topPoly} fill={top} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </g>
  );
}

type HotspotId = "monitor" | "bookshelf" | "sticky" | "about" | "lamp" | "clock" | "mug" | "plane" | "cat";

const HOTSPOT_META: Record<HotspotId, { label?: string; href?: string; zoomOrigin: string }> = {
  monitor: { label: "文章", href: "/posts", zoomOrigin: "50% 45%" },
  bookshelf: { label: "笔记", href: "/notes", zoomOrigin: "78% 62%" },
  sticky: { label: "碎碎念", href: "/moments", zoomOrigin: "64% 58%" },
  about: { label: "关于", href: "/about", zoomOrigin: "10% 8%" },
  lamp: { zoomOrigin: "26% 44%" },
  clock: { label: "时间", zoomOrigin: "82% 28%" },
  mug: { label: "冰美式", zoomOrigin: "72% 70%" },
  plane: { zoomOrigin: "24% 72%" },
  cat: { label: "哈基米", zoomOrigin: "45% 74%" },
};

export function IsometricRoom() {
  const zoomWrapRef = useRef<HTMLDivElement>(null);
  const isoSvgRef = useRef<SVGSVGElement>(null);

  // Direct DOM refs for 60fps paper airplane sweep + progress bar
  const flightPlaneGroupRef = useRef<SVGGElement>(null);
  const flightTrailPolyRef = useRef<SVGPolylineElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const [night, setNight] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );
  const [cursorBlink, setCursorBlink] = useState(true);
  const [boilFrame, setBoilFrame] = useState(0);
  const [nowTime, setNowTime] = useState({ h: 19, m: 35, s: 0, dateStr: "2026.12.28" });
  const [hovered, setHovered] = useState<{ id: HotspotId; label?: string; x: number; y: number } | null>(null);

  // Master One-Flick Cinema Progress `animP` (0 = 30° Isometric Room, 1 = 0° Front POV Desk)
  const [animP, setAnimP] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [targetScene, setTargetScene] = useState<"room" | "desk">("room");

  const animRef = useRef({
    p: 0,
    target: 0 as 0 | 1,
    raf: 0 as number | null,
    startTime: 0,
    startP: 0,
    cooldownUntil: 0,
  });

  const zoomingRef = useRef(false);
  const [zoomState, setZoomState] = useState<{ active: boolean; origin: string }>({
    active: false,
    origin: "50% 50%",
  });

  // Living interactive actors
  const [cat, setCat] = useState<{
    x: number;
    y: number;
    z: number;
    dir: 1 | -1;
    mode: "sleep" | "walk" | "purr" | "held";
    step: number;
  }>({ x: 2.65, y: 3.7, z: 0.02, dir: 1, mode: "sleep", step: 0 });

  // Scene 2 (POV Desk) floor cat drag offset so picking up & dragging the cat works smoothly in BOTH scenes!
  const [povCatDrag, setPovCatDrag] = useState<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 560,
    y: 668,
  });

  // Draggable iced americano mug in BOTH Scene 1 (3D desk plane) and Scene 2 (POV tabletop)!
  const [mugPos, setMugPos] = useState({ x: 4.56, y: 1.32 });
  const [povMugPos, setPovMugPos] = useState({ x: 826, y: 526 });

  // Full-viewport paper airplane (miniature 0.62x in Scene 1 room, 0.92x on Scene 2 POV desk)
  const [planePos, setPlanePos] = useState({ x: 520, y: 420, angle: 49.8, flying: false, scale: 0.62 });
  const [planeTrail, setPlaneTrail] = useState<{ x: number; y: number }[]>([]);
  const [draggingProp, setDraggingProp] = useState<"mug" | "plane" | "cat" | null>(null);

  const planeAnchorsRef = useRef<{ isoHome: Pt2; povHome: Pt2; stageRect: { left: number; top: number; width: number; height: number } }>({
    isoHome: [520, 420],
    povHome: [258, 520],
    stageRect: { left: 140, top: 90, width: 1160, height: 720 },
  });

  const actorRef = useRef({
    cX: 2.65,
    cY: 3.7,
    cZ: 0.02,
    cDir: 1 as 1 | -1,
    cTargetX: 3.9,
    cTargetY: 4.3,
    cMode: "sleep" as "sleep" | "walk",
    cPauseUntil: 0,
    cStep: 0,
    cHeld: false,
  });

  const dragRef = useRef<{
    kind: "mug" | "plane" | "cat" | null;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    lastX: number;
    lastY: number;
    vx: number;
    vy: number;
    smoothAngle: number;
    moved: boolean;
  }>({
    kind: null,
    startClientX: 0,
    startClientY: 0,
    origX: 0,
    origY: 0,
    lastX: 0,
    lastY: 0,
    vx: 0,
    vy: 0,
    smoothAngle: -18,
    moved: false,
  });

  const planeFlightRef = useRef<number | null>(null);
  const catTimerRef = useRef<number | null>(null);
  const catPettedRef = useRef(false);

  // Sync with site-wide Day / Night theme
  useEffect(() => {
    const sync = () => setNight(document.documentElement.classList.contains("dark"));
    sync();

    const onThemeEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ dark?: boolean }>).detail;
      setNight(
        typeof detail?.dark === "boolean"
          ? detail.dark
          : document.documentElement.classList.contains("dark")
      );
    };

    window.dispatchEvent(new CustomEvent("canl:dock-visibility", { detail: { visible: true } }));
    window.addEventListener("canl:theme-change", onThemeEvent);
    document.addEventListener("astro:page-load", sync);
    return () => {
      window.removeEventListener("canl:theme-change", onThemeEvent);
      document.removeEventListener("astro:page-load", sync);
    };
  }, []);

  // Clock, cursor blink, and subtle boil frame for steam/flying plane
  useEffect(() => {
    const syncClock = () => {
      const d = new Date();
      const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(
        d.getDate()
      ).padStart(2, "0")}`;
      setNowTime({ h: d.getHours(), m: d.getMinutes(), s: d.getSeconds(), dateStr });
    };
    syncClock();
    const clockId = window.setInterval(syncClock, 1000);
    const blinkId = window.setInterval(() => setCursorBlink((b) => !b), 520);
    const boilId = window.setInterval(() => setBoilFrame((f) => (f + 1) % 3), 185);
    return () => {
      window.clearInterval(clockId);
      window.clearInterval(blinkId);
      window.clearInterval(boilId);
      if (planeFlightRef.current) cancelAnimationFrame(planeFlightRef.current);
      if (catTimerRef.current) window.clearTimeout(catTimerRef.current);
      if (animRef.current.raf) cancelAnimationFrame(animRef.current.raf);
    };
  }, []);

  // Compute exact viewport pixel anchors for shared 1160x720 stage
  const computeStageRect = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(vw * 0.94, (vh * 0.9 * VB_W) / VB_H);
    const h = (w * VB_H) / VB_W;
    return { left: (vw - w) / 2, top: (vh - h) / 2, width: w, height: h };
  };

  useEffect(() => {
    const syncAnchors = () => {
      const r = computeStageRect();
      const cam0 = getCamera(0);
      const [ix, iy] = project(1.62, 1.38, 1.52, cam0);
      const isoHome: Pt2 = [r.left + (ix / VB_W) * r.width, r.top + (iy / VB_H) * r.height];
      // Parked cleanly on open left desk tabletop (between lamp base and felt mat, leaving right mat free for mouse!)
      const povHome: Pt2 = [r.left + (258 / VB_W) * r.width, r.top + (520 / VB_H) * r.height];
      planeAnchorsRef.current = { isoHome, povHome, stageRect: r };

      const curP = animRef.current.p;
      if (!planeFlightRef.current && dragRef.current.kind !== "plane") {
        if (curP <= 0.005) {
          setPlanePos({ x: isoHome[0], y: isoHome[1], angle: 49.8, flying: false, scale: 0.62 });
        } else if (curP >= 0.995) {
          setPlanePos({ x: povHome[0], y: povHome[1], angle: -19.8, flying: false, scale: 0.92 });
        }
      }
    };
    syncAnchors();
    window.addEventListener("resize", syncAnchors);
    return () => window.removeEventListener("resize", syncAnchors);
  }, []);

  // Forward flight (Scene 1 -> Scene 2, t: 0 -> 1):
  // Zero-jump takeoff from isoHome (+49.8°) -> tilted clockwise loop around rug -> straight diagonal climb across Monitor -> smooth left banking flare landing directly onto povHome (-19.8°)!
  const evalForwardPath = (tRaw: number): Pt2 => {
    const t = clamp(tRaw, 0, 1);
    const { isoHome, povHome, stageRect: r } = planeAnchorsRef.current;
    const vh = typeof window !== "undefined" ? window.innerHeight : 900;
    const pt = (nx: number, ny: number): Pt2 => [r.left + nx * r.width, r.top + ny * r.height];

    const p0 = isoHome;
    const p1 = pt(0.61, 0.78);
    const p2: Pt2 = [r.left + 0.46 * r.width, Math.min(vh - 38, r.top + 0.96 * r.height)];
    const p3 = pt(0.325, 0.78);
    const p4 = pt(0.51, 0.44); // Sweeps cleanly across Monitor center
    const p5 = pt(0.155, 0.61); // Graceful left-side bank above left desk edge
    const p6 = povHome; // Exact Scene 2 resting spot — zero teleport!

    if (t <= 0.2) {
      const u = t / 0.2;
      const c1: Pt2 = [p0[0] + 0.055 * r.width, p0[1] + 0.105 * r.height];
      const c2: Pt2 = [p1[0] + 0.025 * r.width, p1[1] - 0.14 * r.height];
      return cubicBezier(p0, c1, c2, p1, u);
    }
    if (t <= 0.36) {
      const u = (t - 0.2) / 0.16;
      const c1: Pt2 = [p1[0] - 0.02 * r.width, p1[1] + 0.112 * r.height];
      const c2: Pt2 = [p2[0] + 0.09 * r.width, p2[1] + 0.015 * r.height];
      return cubicBezier(p1, c1, c2, p2, u);
    }
    if (t <= 0.52) {
      const u = (t - 0.36) / 0.16;
      const c1: Pt2 = [p2[0] - 0.09 * r.width, p2[1] - 0.015 * r.height];
      const c2: Pt2 = [p3[0] - 0.03 * r.width, p3[1] + 0.115 * r.height];
      return cubicBezier(p2, c1, c2, p3, u);
    }
    if (t <= 0.72) {
      const u = (t - 0.52) / 0.2;
      const c1: Pt2 = [p3[0] + 0.042 * r.width, p3[1] - 0.16 * r.height];
      const c2: Pt2 = [p4[0] - 0.095 * r.width, p4[1] + 0.1 * r.height];
      return cubicBezier(p3, c1, c2, p4, u);
    }
    if (t <= 0.88) {
      const u = (t - 0.72) / 0.16;
      const c1: Pt2 = [p4[0] + 0.08 * r.width, p4[1] - 0.084 * r.height];
      const c2: Pt2 = [p5[0] + 0.038 * r.width, p5[1] - 0.24 * r.height];
      return cubicBezier(p4, c1, c2, p5, u);
    }
    const u = (t - 0.88) / 0.12;
    const c1: Pt2 = [p5[0] - 0.019 * r.width, p5[1] + 0.12 * r.height];
    const c2: Pt2 = [p6[0] - 0.055 * r.width, p6[1] + 0.032 * r.height];
    return cubicBezier(p5, c1, c2, p6, u);
  };

  // Return flight (Scene 2 -> Scene 1, u: 0 -> 1):
  // Zero-jump takeoff directly from povHome (-19.8°) -> graceful high sweep across turning Monitor -> smooth touchdown directly onto isoHome (+49.8°)!
  const evalReturnPath = (uRaw: number): Pt2 => {
    const u = clamp(uRaw, 0, 1);
    const { isoHome, povHome, stageRect: r } = planeAnchorsRef.current;
    const pt = (nx: number, ny: number): Pt2 => [r.left + nx * r.width, r.top + ny * r.height];

    const q0 = povHome;
    const q1 = pt(0.4, 0.26);
    const q2 = isoHome;

    if (u <= 0.52) {
      const s = u / 0.52;
      const c1: Pt2 = [q0[0] + 0.09 * r.width, q0[1] - 0.052 * r.height];
      const c2: Pt2 = [q1[0] - 0.1 * r.width, q1[1] + 0.04 * r.height];
      return cubicBezier(q0, c1, c2, q1, s);
    }
    const s = (u - 0.52) / 0.48;
    const c1: Pt2 = [q1[0] + 0.095 * r.width, q1[1] - 0.038 * r.height];
    const c2: Pt2 = [q2[0] - 0.055 * r.width, q2[1] - 0.105 * r.height];
    return cubicBezier(q1, c1, c2, q2, s);
  };

  // Update the choreographed lead paper airplane directly on SVG refs (100% continuous, ZERO teleport!)
  const updateTransitionPlaneDOM = useCallback((p: number) => {
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleY(${(0.14 + p * 0.86).toFixed(3)})`;
    }
    if (!flightPlaneGroupRef.current || !flightTrailPolyRef.current) return;

    const forward = animRef.current.target === 1;
    // Always evaluate 0 -> 1 along the active direction's dedicated seamless curve!
    const progress = forward ? clamp(p, 0, 1) : clamp(1 - p, 0, 1);
    const evalCurve = forward ? evalForwardPath : evalReturnPath;

    const cur = evalCurve(progress);
    const eps = 0.008;
    const sampleA = evalCurve(Math.max(0, progress - eps));
    const sampleB = evalCurve(Math.min(1, progress + eps));
    const angle = (Math.atan2(sampleB[1] - sampleA[1], sampleB[0] - sampleA[0]) * 180) / Math.PI;

    // Smoothly interpolate exact resting scale between Scene 1 (0.62) and Scene 2 (0.92) + subtle mid-flight foreground swell
    const baseScale = lerp(0.62, 0.92, clamp(p, 0, 1));
    const scale = baseScale + Math.sin(progress * Math.PI) * 0.22;

    flightPlaneGroupRef.current.setAttribute(
      "transform",
      `translate(${cur[0].toFixed(1)}, ${cur[1].toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${scale.toFixed(2)})`
    );
    flightPlaneGroupRef.current.setAttribute("opacity", "1");

    // Terracotta dashed wake trailing seamlessly behind the airplane in BOTH directions
    const trailSpan = forward ? 0.62 : 0.55;
    const tStart = Math.max(0, progress - trailSpan);
    const tEnd = progress;
    const samples = 56;
    const trailPts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const tt = tStart + ((tEnd - tStart) * i) / samples;
      const [tx, ty] = evalCurve(tt);
      trailPts.push(`${tx.toFixed(1)},${ty.toFixed(1)}`);
    }
    const trailOpacity = Math.sin(progress * Math.PI) * 0.92;
    flightTrailPolyRef.current.setAttribute("points", trailPts.join(" "));
    flightTrailPolyRef.current.setAttribute("opacity", trailOpacity.toFixed(2));
  }, []);

  // ================= ONE-FLICK ~1.85s STATELY 3D → 2D CINEMA ORBIT TRIGGER =================
  const triggerScene = useCallback(
    (next: "room" | "desk") => {
      const targetVal: 0 | 1 = next === "desk" ? 1 : 0;
      const a = animRef.current;
      if (a.target === targetVal && (a.p === targetVal || a.raf !== null)) return;

      if (a.raf) {
        cancelAnimationFrame(a.raf);
        a.raf = null;
      }
      if (planeFlightRef.current) {
        cancelAnimationFrame(planeFlightRef.current);
        planeFlightRef.current = null;
        setPlaneTrail([]);
      }

      setHovered(null);
      setTargetScene(next);
      setIsTransitioning(true);

      a.target = targetVal;
      a.startP = a.p;
      a.startTime = performance.now();
      const distance = Math.abs(targetVal - a.startP);
      // Stately ~1.95s orbit with gentle slow takeoff & steady circular cruise
      const duration = Math.max(750, 1950 * distance);

      // Pin flight plane at exact starting position (0.0px displacement!) before first animation frame paints
      updateTransitionPlaneDOM(a.startP);

      const step = (now: number) => {
        const raw = clamp((now - a.startTime) / duration, 0, 1);
        const eased = easeInOutCubic(raw);
        const curP = lerp(a.startP, a.target, eased);
        // Zero-velocity slow takeoff -> calm steady circular cruise -> soft glide into display!
        const planeP = lerp(a.startP, a.target, easeTakeoffCruiseGlide(raw));
        a.p = curP;
        setAnimP(curP);
        updateTransitionPlaneDOM(planeP);

        if (raw < 1) {
          a.raf = requestAnimationFrame(step);
        } else {
          a.p = a.target;
          a.raf = null;
          setAnimP(a.target);
          setIsTransitioning(false);
          updateTransitionPlaneDOM(a.target);
          const { isoHome, povHome } = planeAnchorsRef.current;
          if (a.target === 0) {
            setPlanePos({ x: isoHome[0], y: isoHome[1], angle: 49.8, flying: false, scale: 0.62 });
          } else {
            setPlanePos({ x: povHome[0], y: povHome[1], angle: -19.8, flying: false, scale: 0.92 });
          }
        }
      };

      a.raf = requestAnimationFrame(step);
    },
    [updateTransitionPlaneDOM]
  );

  // Wheel, Touch Swipe, and Keyboard One-Flick Listeners
  useEffect(() => {
    let touchStartY = 0;

    const onWheel = (e: WheelEvent) => {
      if (zoomingRef.current || dragRef.current.kind) return;
      if (Math.abs(e.deltaY) < 10) return;
      const now = performance.now();
      if (now < animRef.current.cooldownUntil) return;

      if (e.deltaY > 0 && animRef.current.target === 0) {
        animRef.current.cooldownUntil = now + 520;
        triggerScene("desk");
      } else if (e.deltaY < 0 && animRef.current.target === 1) {
        animRef.current.cooldownUntil = now + 520;
        triggerScene("room");
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (zoomingRef.current) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        triggerScene("desk");
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        triggerScene("room");
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? 0;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (dragRef.current.kind) return;
      const endY = e.changedTouches[0]?.clientY ?? touchStartY;
      const dy = touchStartY - endY;
      if (dy > 38 && animRef.current.target === 0) {
        triggerScene("desk");
      } else if (dy < -38 && animRef.current.target === 1) {
        triggerScene("room");
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [triggerScene]);

  // Calm autonomous floor cat (active in Scene 1)
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const a = actorRef.current;
    a.cPauseUntil = last + 6500;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (a.cHeld) {
        setCat({ x: a.cX, y: a.cY, z: a.cZ, dir: a.cDir, mode: "held", step: 0 });
      } else if (Math.abs(0.02 - a.cZ) > 0.02) {
        a.cZ += (0.02 - a.cZ) * 0.16;
        setCat({ x: a.cX, y: a.cY, z: a.cZ, dir: a.cDir, mode: "purr", step: 0 });
      } else {
        a.cZ = 0.02;
        if (catPettedRef.current) {
          setCat({ x: a.cX, y: a.cY, z: 0.02, dir: a.cDir, mode: "purr", step: 0 });
        } else if (a.cMode === "sleep") {
          if (now >= a.cPauseUntil) {
            a.cMode = "walk";
            a.cTargetX = 1.7 + Math.random() * 2.9;
            a.cTargetY = 2.6 + Math.random() * 2.3;
          }
          setCat({ x: a.cX, y: a.cY, z: 0.02, dir: a.cDir, mode: "sleep", step: 0 });
        } else {
          const dx = a.cTargetX - a.cX;
          const dy = a.cTargetY - a.cY;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.08) {
            a.cMode = "sleep";
            a.cPauseUntil = now + 8000 + Math.random() * 6000;
            setCat({ x: a.cX, y: a.cY, z: 0.02, dir: a.cDir, mode: "sleep", step: 0 });
          } else {
            a.cDir = dx - dy >= 0 ? 1 : -1;
            const speed = 0.52 * dt;
            a.cX += (dx / dist) * speed;
            a.cY += (dy / dist) * speed;
            a.cStep += dt * 5.2;
            setCat({ x: a.cX, y: a.cY, z: 0.02, dir: a.cDir, mode: "walk", step: Math.sin(a.cStep) });
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Full-Viewport Free-Throw Paper Airplane Glider (works in BOTH Scene 1 and Scene 2!)
  const launchPlane = (startX: number, startY: number, initVx: number, initVy: number) => {
    if (planeFlightRef.current) cancelAnimationFrame(planeFlightRef.current);

    let x = startX;
    let y = startY;
    const hasThrow = Math.hypot(initVx, initVy) > 1.2;
    let vx = hasThrow ? clamp(initVx, -10, 10) : 6.0;
    let vy = hasThrow ? clamp(initVy, -8.5, 5.5) : -4.5;
    let smoothAngle = (Math.atan2(vy, vx) * 180) / Math.PI;
    const trail: { x: number; y: number }[] = [{ x, y }];
    let frame = 0;

    const step = () => {
      frame += 1;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const inDesk = animRef.current.target === 1;
      const home = inDesk ? planeAnchorsRef.current.povHome : planeAnchorsRef.current.isoHome;
      const restScale = inDesk ? 0.92 : 0.62;
      const restAngle = inDesk ? -19.8 : 49.8;

      vy += 0.06;
      vx *= 0.992;
      vy *= 0.992;

      if (frame > 88) {
        vx += (home[0] - x) * 0.0038;
        vy += (home[1] - y) * 0.0038;
        vx *= 0.948;
        vy *= 0.948;
      }

      x = clamp(x + vx, 28, vw - 28);
      y = clamp(y + vy, 28, vh - 28);

      if (x <= 30 || x >= vw - 30) vx *= -0.7;
      if (y <= 30) vy = Math.abs(vy) * 0.6;
      if (y >= vh - 30) vy = -Math.abs(vy) * 0.55;

      const targetAngle = (Math.atan2(vy, vx) * 180) / Math.PI;
      let delta = targetAngle - smoothAngle;
      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      smoothAngle += delta * 0.14;

      setPlanePos({ x, y, angle: smoothAngle, flying: true, scale: restScale });

      if (frame % 2 === 0) {
        trail.push({ x, y });
        if (trail.length > 54) trail.shift();
        setPlaneTrail([...trail]);
      }

      const settled = frame > 145 && Math.hypot(home[0] - x, home[1] - y) < 10 && Math.hypot(vx, vy) < 0.9;
      if (settled || frame > 270) {
        setPlanePos({ x: home[0], y: home[1], angle: restAngle, flying: false, scale: restScale });
        setPlaneTrail([]);
        planeFlightRef.current = null;
        return;
      }

      planeFlightRef.current = requestAnimationFrame(step);
    };

    planeFlightRef.current = requestAnimationFrame(step);
  };

  const clientToSvg = (cx: number, cy: number): [number, number] => {
    const svg = isoSvgRef.current;
    if (!svg) return [580, 360];
    const r = svg.getBoundingClientRect();
    return [((cx - r.left) / Math.max(r.width, 1)) * VB_W, ((cy - r.top) / Math.max(r.height, 1)) * VB_H];
  };

  // Global pointer drag handler
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d.kind) return;

      if (Math.hypot(e.clientX - d.startClientX, e.clientY - d.startClientY) > 5) {
        d.moved = true;
      }

      if (d.kind === "plane") {
        const curX = clamp(d.origX + (e.clientX - d.startClientX), 24, window.innerWidth - 24);
        const curY = clamp(d.origY + (e.clientY - d.startClientY), 24, window.innerHeight - 24);
        d.vx = (curX - d.lastX) * 0.72;
        d.vy = (curY - d.lastY) * 0.72;
        d.lastX = curX;
        d.lastY = curY;
        if (Math.hypot(d.vx, d.vy) > 2.2) {
          const targetAng = (Math.atan2(d.vy, d.vx) * 180) / Math.PI;
          let diff = targetAng - d.smoothAngle;
          while (diff > 180) diff -= 360;
          while (diff < -180) diff += 360;
          d.smoothAngle += diff * 0.18;
        }
        setPlanePos((prev) => ({ ...prev, x: curX, y: curY, angle: d.smoothAngle, flying: true }));
        return;
      }

      const [sx, sy] = clientToSvg(e.clientX, e.clientY);
      const cam = getCamera(clamp(animRef.current.p / 0.85, 0, 1));

      if (d.kind === "mug") {
        if (animRef.current.target === 1) {
          // Scene 2 POV Desk: slide iced americano smoothly across the tabletop!
          setPovMugPos({
            x: clamp(sx, 148, 1005),
            y: clamp(sy, 488, 548),
          });
        } else {
          const [ix, iy] = screenToWorldPlane(sx, sy, 1.48, cam);
          setMugPos({
            x: clamp(ix, 1.55, 4.75),
            y: clamp(iy, 0.5, 1.6),
          });
        }
      } else if (d.kind === "cat") {
        if (animRef.current.target === 1) {
          // Scene 2 POV Desk: drag cat freely anywhere on the 1160x720 desk/floor stage!
          const nx = clamp(sx, 120, 1040);
          const ny = clamp(sy, 180, 675);
          setPovCatDrag((prev) => {
            if (Math.abs(nx - prev.x) > 3) {
              actorRef.current.cDir = nx >= prev.x ? 1 : -1;
            }
            return { active: true, x: nx, y: ny };
          });
          actorRef.current.cX = clamp(1.2 + ((nx - 320) / 520) * 4.0, 1.2, 5.2);
          actorRef.current.cZ = 0.45;
        } else {
          const [ix, iy] = screenToWorldPlane(sx, sy, 0.45, cam);
          const prevX = actorRef.current.cX;
          const prevY = actorRef.current.cY;
          const nx = clamp(ix, 1.2, 5.2);
          const ny = clamp(iy, 2.2, 5.6);
          if (Math.hypot(nx - prevX, ny - prevY) > 0.04) {
            actorRef.current.cDir = nx - prevX - (ny - prevY) >= 0 ? 1 : -1;
          }
          actorRef.current.cX = nx;
          actorRef.current.cY = ny;
          actorRef.current.cZ = 0.45;
        }
      }
    };

    const onUp = () => {
      const d = dragRef.current;
      if (!d.kind) return;
      const kind = d.kind;
      const wasClick = !d.moved;
      const vx = d.vx;
      const vy = d.vy;
      const lx = d.lastX;
      const ly = d.lastY;

      d.kind = null;
      setDraggingProp(null);

      if (kind === "plane") {
        if (wasClick) {
          launchPlane(planePos.x, planePos.y, 6.0, -4.5);
        } else {
          launchPlane(
            clamp(lx, 28, window.innerWidth - 28),
            clamp(ly, 28, window.innerHeight - 28),
            vx * 0.45,
            vy * 0.45
          );
        }
      } else if (kind === "cat") {
        actorRef.current.cHeld = false;
        actorRef.current.cMode = "sleep";
        actorRef.current.cPauseUntil = performance.now() + 7500;
        setPovCatDrag((prev) => ({ ...prev, active: false }));
        catPettedRef.current = true;
        if (catTimerRef.current) window.clearTimeout(catTimerRef.current);
        catTimerRef.current = window.setTimeout(() => {
          catPettedRef.current = false;
        }, 1800);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [planePos.x, planePos.y]);

  const startPropDrag = (kind: "mug" | "plane" | "cat", e: React.PointerEvent) => {
    e.stopPropagation();
    if (kind === "plane" && isTransitioning) return;
    if (kind === "plane" && planeFlightRef.current) {
      cancelAnimationFrame(planeFlightRef.current);
      planeFlightRef.current = null;
      setPlaneTrail([]);
    }
    if (kind === "cat") {
      actorRef.current.cHeld = true;
      if (animRef.current.target === 1) {
        const [sx, sy] = clientToSvg(e.clientX, e.clientY);
        setPovCatDrag({ active: true, x: clamp(sx, 120, 1040), y: clamp(sy, 180, 675) });
      }
    }

    dragRef.current = {
      kind,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: planePos.x,
      origY: planePos.y,
      lastX: planePos.x,
      lastY: planePos.y,
      vx: 0,
      vy: 0,
      smoothAngle: planePos.angle,
      moved: false,
    };
    setDraggingProp(kind);
    setHovered(null);
  };

  const toggleSiteTheme = () => {
    const next = !night;
    setNight(next);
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
  };

  const handleHotspotClick = (id: HotspotId) => {
    if (zoomingRef.current || isTransitioning) return;
    if (id === "lamp") {
      toggleSiteTheme();
      return;
    }
    const meta = HOTSPOT_META[id];
    if (meta.href) {
      zoomingRef.current = true;
      setHovered(null);
      setZoomState({ active: true, origin: meta.zoomOrigin });
      if (zoomWrapRef.current) {
        zoomWrapRef.current.style.transition = "transform 500ms cubic-bezier(0.22, 1, 0.36, 1)";
        zoomWrapRef.current.style.transformOrigin = meta.zoomOrigin;
        zoomWrapRef.current.style.transform = "scale(1.62)";
      }
      window.setTimeout(() => navigate(meta.href!), 390);
    }
  };

  const bindHover = (id: HotspotId) => ({
    onMouseEnter: (e: React.MouseEvent) => {
      if (draggingProp || isTransitioning) return;
      setHovered({ id, label: HOTSPOT_META[id].label, x: e.clientX, y: e.clientY });
    },
    onMouseMove: (e: React.MouseEvent) => {
      if (draggingProp || isTransitioning) return;
      setHovered({ id, label: HOTSPOT_META[id].label, x: e.clientX, y: e.clientY });
    },
    onMouseLeave: () => setHovered((prev) => (prev?.id === id ? null : prev)),
  });

  // ================= LIVE 3D → 2D CAMERA PHASE COMPUTATION =================
  // Orbit completes cleanly over p = 0.00 -> 0.86; final 0.80 -> 0.99 pixel-aligned morph sharpens into 2D POV Desk
  const orbitT = clamp(animP / 0.86, 0, 1);
  const cam = getCamera(orbitT);

  const isoLayerOpacity = 1 - smoothstep(0.82, 0.98, animP);
  const roomShellOpacity = 1 - smoothstep(0.42, 0.78, animP); // Left wall, floor slab, bookcase & cat gracefully exit as left wall swings out!
  const povLayerOpacity = smoothstep(0.8, 0.98, animP);
  const propScaleFactor = cam.scale / 73.2; // Keeps mug/lamp/cat proportional during 3D dolly zoom!

  // ================= 3-FACE ARCHITECTURAL PAPER PALETTE (DAY & MIDNIGHT BLUE) =================
  const ink = night ? "#ece9df" : "#181816";
  const inkMuted = night ? "rgba(236,233,223,0.45)" : "rgba(24,24,22,0.34)";
  const bgPaper = night ? "#12151e" : "#f5f3ec";
  const faceTop = night ? "#222634" : "#fdfcf8";
  const faceLeft = night ? "#1b1f2c" : "#f2efe6";
  const faceRight = night ? "#151824" : "#e5e1d6";
  const cutEdge = night ? "#2c3144" : "#dcd7ca";
  const darkTop = night ? "#2d3244" : "#282826";
  const darkLeft = night ? "#232736" : "#1e1e1c";
  const darkRight = night ? "#181b26" : "#141412";
  const accent = "#d9480f";
  const accentDark = "#b5390a";
  const accentLight = "#eb612a";

  const isHover = (id: HotspotId) => hovered?.id === id;
  const liveBoil = `url(#iso-boil-${boilFrame})`;

  // Dynamic projected positions in live 3D camera
  const [mugPx, mugPy] = project(mugPos.x, mugPos.y, 1.48, cam);
  const [catPx, catPy] = project(cat.x, cat.y, cat.z, cam);
  // Clock on right/back wall rotates straight to (949, 196) matching Scene 2's top-right clock!
  const [clockCx, clockCy] = project(5.26, 0.04, 3.16, cam);

  // Room dimensions
  const W = 6.2;
  const D = 6.2;
  const H = 4.35;
  const TH = 0.28;

  // Clock hand angles (shared between Scene 1 3D clock & Scene 2 2D front clock!)
  const secRad = (nowTime.s * 6 * Math.PI) / 180;
  const minRad = ((nowTime.m * 6 + nowTime.s * 0.1) * Math.PI) / 180;
  const hourRad = (((nowTime.h % 12) * 30 + nowTime.m * 0.5) * Math.PI) / 180;

  return (
    <main
      className="relative w-full h-[100svh] overflow-hidden select-none flex items-center justify-center transition-colors duration-600"
      style={{ backgroundColor: bgPaper, color: ink }}
    >
      {/* Shared Architectural Cotton Paper Grid Background */}
      <div
        aria-hidden="true"
        className="film-grain pointer-events-none fixed inset-0 z-[1]"
        style={{ opacity: night ? 0.06 : 0.05 }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          backgroundImage: night
            ? "linear-gradient(to right, rgba(236,233,223,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(236,233,223,0.03) 1px, transparent 1px)"
            : "linear-gradient(to right, rgba(24,24,22,0.032) 1px, transparent 1px), linear-gradient(to bottom, rgba(24,24,22,0.032) 1px, transparent 1px)",
          backgroundSize: "34px 34px",
        }}
      />

      {/* Shared 1160x720 Exact-Aligned Stage Container for BOTH 3D Orbiting Room & 2D Front POV Desk */}
      <div
        ref={zoomWrapRef}
        style={{
          transformOrigin: zoomState.origin,
          width: "min(94vw, calc(90svh * 1160 / 720))",
        }}
        className="relative z-10 aspect-[1160/720] flex items-center justify-center"
      >
        {/* ================= LAYER 1: REAL-TIME 3D → 2D ORBITING PAPER ROOM ================= */}
        <svg
          ref={isoSvgRef}
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          style={{
            opacity: isoLayerOpacity,
            pointerEvents: animP < 0.25 ? "auto" : "none",
            visibility: isoLayerOpacity < 0.01 ? "hidden" : "visible",
          }}
          className="absolute inset-0 w-full h-full overflow-visible"
        >
          <defs>
            {[3, 13, 27].map((seed, idx) => (
              <filter key={seed} id={`iso-boil-${idx}`} x="-12%" y="-12%" width="124%" height="124%">
                <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed={seed} result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="1.5" xChannelSelector="R" yChannelSelector="G" />
              </filter>
            ))}
            <pattern id="iso-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1="0" y1="0" x2="0" y2="7" stroke={ink} strokeOpacity="0.12" strokeWidth="1.1" />
            </pattern>
            <pattern id="iso-hatch-dense" width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
              <line x1="0" y1="0" x2="0" y2="5.5" stroke={ink} strokeOpacity="0.18" strokeWidth="1.2" />
            </pattern>
            <pattern id="iso-hatch-accent" width="6.5" height="6.5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
              <line x1="0" y1="0" x2="0" y2="6.5" stroke={accent} strokeOpacity="0.3" strokeWidth="1.4" />
            </pattern>
            <filter id="diorama-shadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow
                dx="0"
                dy="22"
                stdDeviation="16"
                floodColor={night ? "#030408" : "#181816"}
                floodOpacity={night ? "0.52" : "0.13"}
              />
            </filter>
          </defs>

          {/* 1. ROOM SHELL (Floor Slab + Left/Back Walls + Left Window + Bookshelf — smoothly swings out as yaw -> 0°) */}
          <g style={{ opacity: roomShellOpacity }}>
            <g filter={animP < 0.05 ? "url(#diorama-shadow)" : undefined}>
              {/* Floor Cutaway Base Slab */}
              <Box3D
                cam={cam}
                x={-TH}
                y={-TH}
                z={-TH}
                dx={W + TH}
                dy={D + TH}
                dz={TH}
                top={faceLeft}
                front={cutEdge}
                right={faceRight}
                stroke={ink}
                strokeWidth={2}
                hatchRight
              />
              {/* Floorboard Lines */}
              {[1, 2, 3, 4, 5].map((i) => {
                const [x1, y1] = project(0, i, 0.002, cam);
                const [x2, y2] = project(W, i, 0.002, cam);
                return (
                  <line
                    key={`fl-${i}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={inkMuted}
                    strokeWidth="0.9"
                    strokeOpacity="0.45"
                  />
                );
              })}
              {/* Left Back Wall */}
              <Box3D
                cam={cam}
                x={-TH}
                y={-TH}
                z={0}
                dx={TH}
                dy={D + TH}
                dz={H}
                top={cutEdge}
                front={cutEdge}
                right={faceLeft}
                stroke={ink}
                strokeWidth={2}
              />
              {/* Right/Back Wall behind Desk */}
              <Box3D
                cam={cam}
                x={0}
                y={-TH}
                z={0}
                dx={W}
                dy={TH}
                dz={H}
                top={cutEdge}
                front={faceRight}
                right={cutEdge}
                stroke={ink}
                strokeWidth={2}
                hatchFront
              />
              {/* Baseboards */}
              {cam.sinY > 0.04 && (
                <polygon
                  points={polyPts(
                    [
                      [0.01, 0, 0],
                      [0.01, D, 0],
                      [0.01, D, 0.24],
                      [0.01, 0, 0.24],
                    ],
                    cam
                  )}
                  fill={faceRight}
                  stroke={ink}
                  strokeWidth="1.4"
                />
              )}
              <polygon
                points={polyPts(
                  [
                    [0, 0.01, 0],
                    [W, 0.01, 0],
                    [W, 0.01, 0.24],
                    [0, 0.01, 0.24],
                  ],
                  cam
                )}
                fill={cutEdge}
                stroke={ink}
                strokeWidth="1.4"
              />
            </g>

            {/* Left Wall Recessed 3D Window */}
            {cam.sinY > 0.05 && (
              <g>
                <polygon
                  points={polyPts(
                    [
                      [0.02, 0.85, 1.45],
                      [0.02, 3.45, 1.45],
                      [0.02, 3.45, 3.65],
                      [0.02, 0.85, 3.65],
                    ],
                    cam
                  )}
                  fill={night ? "#0c1224" : "#eaf0f5"}
                  stroke={ink}
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <clipPath id="iso-win-clip">
                  <polygon
                    points={polyPts(
                      [
                        [0.02, 0.9, 1.5],
                        [0.02, 3.4, 1.5],
                        [0.02, 3.4, 3.6],
                        [0.02, 0.9, 3.6],
                      ],
                      cam
                    )}
                  />
                </clipPath>
                <g clipPath="url(#iso-win-clip)">
                  <polygon
                    points={polyPts(
                      [
                        [0.02, 0.9, 1.5],
                        [0.02, 3.4, 1.5],
                        [0.02, 3.4, 2.05],
                        [0.02, 2.7, 2.28],
                        [0.02, 1.9, 2.02],
                        [0.02, 1.25, 2.22],
                        [0.02, 0.9, 1.98],
                      ],
                      cam
                    )}
                    fill={night ? "#162038" : "#dce3e9"}
                    stroke={ink}
                    strokeWidth="1.2"
                  />
                  {!night && (
                    <g className="paper-cloud-a">
                      {(() => {
                        const [cx, cy] = project(0.02, 2.2, 3.05, cam);
                        return (
                          <path
                            d={`M${cx - 24} ${cy + 6} Q${cx - 22} ${cy - 8} ${cx - 8} ${cy - 6} Q${cx + 2} ${cy - 18} ${cx + 16} ${cy - 6} Q${cx + 28} ${cy - 4} ${cx + 26} ${cy + 8} Z`}
                            fill={faceTop}
                            stroke={ink}
                            strokeWidth="1.5"
                          />
                        );
                      })()}
                    </g>
                  )}
                  {night && (
                    <g>
                      {(() => {
                        const [mx, my] = project(0.02, 1.55, 3.05, cam);
                        return (
                          <path
                            d={`M${mx} ${my - 14} A14 14 0 1 0 ${mx + 14} ${my + 6} A11 11 0 1 1 ${mx} ${my - 14} Z`}
                            fill="#fde6b8"
                            stroke={ink}
                            strokeWidth="1.3"
                          />
                        );
                      })()}
                      {[
                        [2.75, 3.15],
                        [2.25, 2.85],
                        [3.05, 2.65],
                        [1.25, 2.55],
                      ].map(([wy, wz], i) => {
                        const [sx, sy] = project(0.02, wy, wz, cam);
                        return (
                          <circle
                            key={i}
                            cx={sx}
                            cy={sy}
                            r={i === 0 ? 2.4 : 1.7}
                            fill={i === 0 ? accent : "#fff4d6"}
                            className="window-star-fall"
                            style={{
                              animationDuration: `${7.6 + i * 1.15}s`,
                              animationDelay: `${-i * 2.1}s`,
                            }}
                          />
                        );
                      })}
                    </g>
                  )}
                </g>
                {(() => {
                  const [a1, a2] = project(0.03, 2.15, 1.45, cam);
                  const [b1, b2] = project(0.03, 2.15, 3.65, cam);
                  const [c1, c2] = project(0.03, 0.85, 2.55, cam);
                  const [d1, d2] = project(0.03, 3.45, 2.55, cam);
                  return (
                    <g stroke={ink} strokeWidth="2.3">
                      <line x1={a1} y1={a2} x2={b1} y2={b2} />
                      <line x1={c1} y1={c2} x2={d1} y2={d2} />
                    </g>
                  );
                })()}
                <Box3D
                  cam={cam}
                  x={0}
                  y={0.78}
                  z={1.36}
                  dx={0.18}
                  dy={2.74}
                  dz={0.11}
                  top={faceTop}
                  front={faceLeft}
                  right={faceRight}
                  stroke={ink}
                  strokeWidth={1.6}
                />
                {!night && (
                  <polygon
                    points={polyPts(
                      [
                        [0.05, 0.9, 0.005],
                        [0.05, 3.4, 0.005],
                        [2.6, 3.9, 0.005],
                        [2.6, 1.4, 0.005],
                      ],
                      cam
                    )}
                    fill="#ffffff"
                    fillOpacity="0.45"
                    pointerEvents="none"
                  />
                )}
              </g>
            )}

            {/* Open Floor Rug */}
            <g>
              <polygon
                points={polyPts(
                  [
                    [1.45, 2.2, 0.008],
                    [5.05, 2.2, 0.008],
                    [5.05, 5.2, 0.008],
                    [1.45, 5.2, 0.008],
                  ],
                  cam
                )}
                fill={night ? "#191d2b" : "#ebe7dc"}
                stroke={ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <polygon
                points={polyPts(
                  [
                    [1.62, 2.38, 0.01],
                    [4.88, 2.38, 0.01],
                    [4.88, 5.02, 0.01],
                    [1.62, 5.02, 0.01],
                  ],
                  cam
                )}
                fill="url(#iso-hatch)"
                stroke={inkMuted}
                strokeWidth="1.1"
                strokeDasharray="4 4"
              />
            </g>

            {/* Left-Wall 3D Architectural Bookshelf */}
            <g
              role="button"
              tabIndex={0}
              aria-label="立体书架 — 点击进入学习笔记"
              onClick={() => handleHotspotClick("bookshelf")}
              onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("bookshelf")}
              {...bindHover("bookshelf")}
              className="cursor-pointer outline-none"
            >
              <Box3D
                cam={cam}
                x={0.02}
                y={3.95}
                z={0}
                dx={0.68}
                dy={1.8}
                dz={2.75}
                top={faceTop}
                front={faceLeft}
                right={faceRight}
                stroke={ink}
                strokeWidth={1.9}
              />
              {[0.18, 1.02, 1.86].map((sz, shelfIdx) => (
                <g key={shelfIdx}>
                  {cam.sinY > 0.05 && (
                    <polygon
                      points={polyPts(
                        [
                          [0.69, 4.08, sz],
                          [0.69, 5.62, sz],
                          [0.69, 5.62, sz + 0.72],
                          [0.69, 4.08, sz + 0.72],
                        ],
                        cam
                      )}
                      fill={night ? "#10131d" : "#d8d3c5"}
                      stroke={ink}
                      strokeWidth="1.3"
                    />
                  )}
                  {[
                    { y: 4.16, dy: 0.21, h: 0.56, col: darkTop, l: darkLeft, r: darkRight },
                    { y: 4.39, dy: 0.2, h: 0.62, col: faceTop, l: faceLeft, r: faceRight },
                    {
                      y: 4.61,
                      dy: 0.21,
                      h: 0.58,
                      col: shelfIdx === 2 ? accentLight : faceTop,
                      l: shelfIdx === 2 ? accent : faceLeft,
                      r: shelfIdx === 2 ? accentDark : faceRight,
                      pop: shelfIdx === 2,
                    },
                    { y: 4.84, dy: 0.19, h: 0.52, col: darkTop, l: darkLeft, r: darkRight },
                    {
                      y: 5.05,
                      dy: 0.21,
                      h: 0.6,
                      col: shelfIdx === 1 ? accentLight : faceTop,
                      l: shelfIdx === 1 ? accent : faceLeft,
                      r: shelfIdx === 1 ? accentDark : faceRight,
                      pop: shelfIdx === 1,
                    },
                    { y: 5.28, dy: 0.2, h: 0.54, col: faceTop, l: faceLeft, r: faceRight },
                  ].map((bk, bi) => {
                    const pullOut = bk.pop && isHover("bookshelf") ? 0.2 : 0;
                    return (
                      <Box3D
                        key={bi}
                        cam={cam}
                        x={0.18 + pullOut}
                        y={bk.y}
                        z={sz + 0.02}
                        dx={0.49}
                        dy={bk.dy}
                        dz={bk.h}
                        top={bk.col}
                        front={bk.l}
                        right={bk.r}
                        stroke={ink}
                        strokeWidth={1.3}
                      />
                    );
                  })}
                  <Box3D
                    cam={cam}
                    x={0.02}
                    y={4.06}
                    z={sz + 0.72}
                    dx={0.68}
                    dy={1.58}
                    dz={0.12}
                    top={faceTop}
                    front={faceLeft}
                    right={faceRight}
                    stroke={ink}
                    strokeWidth={1.35}
                  />
                </g>
              ))}
              <Box3D
                cam={cam}
                x={0.02}
                y={5.63}
                z={0}
                dx={0.68}
                dy={0.12}
                dz={2.75}
                top={faceTop}
                front={faceLeft}
                right={faceRight}
                stroke={ink}
                strokeWidth={1.8}
              />
              <Box3D
                cam={cam}
                x={0.02}
                y={3.95}
                z={2.66}
                dx={0.68}
                dy={1.8}
                dz={0.1}
                top={faceTop}
                front={faceLeft}
                right={faceRight}
                stroke={ink}
                strokeWidth={1.8}
              />
            </g>

            {/* Autonomous & Draggable Floor Cat (哈基米) */}
            <g
              role="button"
              tabIndex={0}
              aria-label="哈基米 — 可拎起拖动或点击抚摸"
              onPointerDown={(e) => startPropDrag("cat", e)}
              {...bindHover("cat")}
              className={`touch-none outline-none ${cat.mode === "held" ? "cursor-grabbing" : "cursor-grab"}`}
              transform={`translate(${catPx.toFixed(1)}, ${catPy.toFixed(1)}) scale(${propScaleFactor.toFixed(2)})`}
            >
              <rect x="-42" y="-38" width="94" height="68" fill="transparent" />
              <ellipse
                cx="0"
                cy={cat.mode === "held" ? "26" : "8"}
                rx={cat.mode === "held" ? "16" : "24"}
                ry="7"
                fill={ink}
                fillOpacity={cat.mode === "held" ? "0.1" : "0.14"}
              />
              <g transform={`scale(${cat.dir}, 1)`}>
                <path
                  d="M-24 0 Q-38 -5 -36 -20 Q-34 -28 -26 -26"
                  fill="none"
                  stroke={ink}
                  strokeWidth="5"
                  strokeLinecap="round"
                  className={cat.mode === "purr" || cat.mode === "held" ? "paper-tail-fast" : "paper-tail-slow"}
                  style={{ transformOrigin: "-24px 0px" }}
                />
                <path
                  d="M-24 0 Q-38 -5 -36 -20 Q-34 -28 -26 -26"
                  fill="none"
                  stroke={faceTop}
                  strokeWidth="2"
                  strokeLinecap="round"
                  className={cat.mode === "purr" || cat.mode === "held" ? "paper-tail-fast" : "paper-tail-slow"}
                  style={{ transformOrigin: "-24px 0px" }}
                />
                {cat.mode === "walk" || cat.mode === "held" ? (
                  <g transform={`translate(0, ${cat.mode === "held" ? "2" : (-Math.abs(cat.step) * 2).toFixed(1)})`}>
                    <line x1="-16" y1="4" x2={(-16 + (cat.mode === "held" ? -3 : cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="-7" y1="4" x2={(-7 + (cat.mode === "held" ? 2 : -cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="9" y1="4" x2={(9 + (cat.mode === "held" ? -2 : cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="16" y1="4" x2={(16 + (cat.mode === "held" ? 3 : -cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                    <rect x="-25" y="-14" width="46" height="20" rx="10" fill={faceTop} stroke={ink} strokeWidth="2.1" />
                    <path d="M10 -8 L12 -26 L20 -18 L28 -18 L35 -26 L36 -8 C36 2 10 4 10 -8 Z" fill={faceTop} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
                    <circle cx="19" cy="-11" r="1.9" fill={ink} />
                    <circle cx="28" cy="-11" r="1.9" fill={ink} />
                    <circle cx="24" cy="-7" r="1.6" fill={accent} />
                  </g>
                ) : (
                  <g>
                    <path d="M-26 8 C-24 -14 2 -22 20 -14 C32 -8 36 4 30 12 L-22 12 Z" fill={faceTop} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
                    <path d="M4 4 L3 -14 L13 -6 L22 -6 L30 -15 L31 4 C31 12 4 14 4 4 Z" fill={faceTop} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
                    {cat.mode === "purr" || isHover("cat") ? (
                      <>
                        <path d="M10 -1 Q13 -5 16 -1" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
                        <path d="M20 -1 Q23 -5 26 -1" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
                      </>
                    ) : (
                      <>
                        <path d="M10 -1 Q13 2 16 -1" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
                        <path d="M20 -1 Q23 2 26 -1" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
                      </>
                    )}
                    <circle cx="18" cy="3" r="1.6" fill={accent} />
                  </g>
                )}
              </g>
              {(cat.mode === "sleep" || cat.mode === "purr") && (
                <text
                  x="0"
                  y="-24"
                  textAnchor="middle"
                  fill={cat.mode === "purr" ? accent : inkMuted}
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="ui-monospace, monospace"
                >
                  {cat.mode === "purr" ? "purr~" : "zzz"}
                </text>
              )}
            </g>
          </g>

          {/* 2. BACK-WALL ANALOG CLOCK (Rotates smoothly from oblique oval into perfect circle at Scene 2's top-right!) */}
          {(() => {
            const clkPt = (rad: number, len: number): Pt2 =>
              project(5.26 + Math.sin(rad) * len, 0.05, 3.16 + Math.cos(rad) * len, cam);
            const ringPts = Array.from({ length: 28 }, (_, i) => {
              const a = (i / 28) * Math.PI * 2;
              const [px, py] = clkPt(a, 0.36);
              return `${px.toFixed(1)},${py.toFixed(1)}`;
            }).join(" ");

            const [hx, hy] = clkPt(hourRad, 0.18);
            const [mx, my] = clkPt(minRad, 0.25);
            const [sx, sy] = clkPt(secRad, 0.28);

            return (
              <g {...bindHover("clock")} className="cursor-default">
                <circle cx={clockCx} cy={clockCy} r="44" fill="transparent" />
                <polygon
                  points={ringPts}
                  fill={faceTop}
                  stroke={isHover("clock") ? accent : ink}
                  strokeWidth={isHover("clock") ? "2.4" : "2.1"}
                />
                {[0, 3, 6, 9].map((q) => {
                  const a = (q * 30 * Math.PI) / 180;
                  const [p1x, p1y] = clkPt(a, 0.27);
                  const [p2x, p2y] = clkPt(a, 0.33);
                  return <line key={q} x1={p1x} y1={p1y} x2={p2x} y2={p2y} stroke={ink} strokeWidth="2.1" />;
                })}
                <line x1={clockCx} y1={clockCy} x2={hx} y2={hy} stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
                <line x1={clockCx} y1={clockCy} x2={mx} y2={my} stroke={ink} strokeWidth="2" strokeLinecap="round" />
                <line x1={clockCx} y1={clockCy} x2={sx} y2={sy} stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
                <circle cx={clockCx} cy={clockCy} r="3" fill={accent} />
              </g>
            );
          })()}

          {/* 3. 1:1 PIXEL-ALIGNED 3D DESK & CORE PROPS (Physically turns 45° -> 0° directly onto Scene 2!) */}
          <g>
            {/* Ground Shadow */}
            <polygon
              points={polyPts(
                [
                  [1.1, 0.2, 0.012],
                  [5.4, 0.2, 0.012],
                  [5.4, 1.9, 0.012],
                  [1.1, 1.9, 0.012],
                ],
                cam
              )}
              fill={ink}
              fillOpacity={night ? "0.26" : "0.08"}
              style={{ opacity: roomShellOpacity }}
            />
            {/* 4 Desk Legs */}
            {[
              [1.16, 0.24],
              [5.2, 0.24],
              [1.16, 1.62],
              [5.2, 1.62],
            ].map(([lx, ly], idx) => (
              <Box3D
                key={idx}
                cam={cam}
                x={lx}
                y={ly}
                z={0}
                dx={0.14}
                dy={0.14}
                dz={1.34}
                top={darkTop}
                front={faceLeft}
                right={faceRight}
                stroke={ink}
                strokeWidth={1.7}
              />
            ))}
            {/* Desk Tabletop Slab (x: 1.05..5.45, y: 0.14..1.86, z: 1.34..1.48) */}
            <Box3D
              cam={cam}
              x={1.05}
              y={0.14}
              z={1.34}
              dx={4.4}
              dy={1.72}
              dz={0.14}
              top={faceTop}
              front={faceLeft}
              right={faceRight}
              stroke={ink}
              strokeWidth={2.1}
              hatchFront
            />
            {/* Dark Felt Desk Mat */}
            <polygon
              points={polyPts(
                [
                  [1.92, 0.62, 1.484],
                  [4.68, 0.62, 1.484],
                  [4.68, 1.56, 1.484],
                  [1.92, 1.56, 1.484],
                ],
                cam
              )}
              fill={darkLeft}
              stroke={ink}
              strokeWidth="1.6"
            />

            {/* Nighttime Physically Aimed Lamp Light Pool & Volumetric Cone on 3D Desk */}
            <g pointerEvents="none" style={{ opacity: night ? 1 : 0, transition: "opacity 450ms ease" }}>
              {/* Warm elliptical-ish pool aimed down-right from the -30° tilted lamp shade */}
              <polygon
                points={polyPts(
                  [
                    [1.82, 0.45, 1.488],
                    [3.95, 0.45, 1.488],
                    [4.2, 1.66, 1.488],
                    [2.05, 1.66, 1.488],
                  ],
                  cam
                )}
                fill={accent}
                fillOpacity="0.16"
              />
              <polygon
                points={polyPts(
                  [
                    [1.82, 0.45, 1.488],
                    [3.95, 0.45, 1.488],
                    [4.2, 1.66, 1.488],
                    [2.05, 1.66, 1.488],
                  ],
                  cam
                )}
                fill="url(#iso-hatch-accent)"
                opacity="0.6"
              />
              {(() => {
                const [hX, hY] = project(1.76, 0.68, 2.74, cam);
                const lampS = lerp(0.95, 1.38, orbitT);
                // Exact world coords of rotated (-30°) shade mouth left lip (-22, 20) & right lip (+22, 20)
                const cos30 = 0.866;
                const sin30 = 0.5;
                const lLipX = hX + (-22 * cos30 + 20 * sin30) * lampS;
                const lLipY = hY + (22 * sin30 + 20 * cos30) * lampS;
                const rLipX = hX + (22 * cos30 + 20 * sin30) * lampS;
                const rLipY = hY + (-22 * sin30 + 20 * cos30) * lampS;
                const [bLX, bLY] = project(2.05, 1.62, 1.49, cam);
                const [bRX, bRY] = project(3.98, 1.42, 1.49, cam);
                const conePts = `${lLipX.toFixed(1)},${lLipY.toFixed(1)} ${rLipX.toFixed(1)},${rLipY.toFixed(1)} ${bRX.toFixed(1)},${bRY.toFixed(1)} ${bLX.toFixed(1)},${bLY.toFixed(1)}`;
                return (
                  <>
                    <polygon points={conePts} fill={accent} fillOpacity="0.12" />
                    <polygon points={conePts} fill="url(#iso-hatch-accent)" opacity="0.45" />
                  </>
                );
              })()}
            </g>

            {/* 3A. ARCHITECT DESK LAMP (Aligned to Scene 2 Lamp!) */}
            <g
              role="button"
              tabIndex={0}
              aria-label="台灯 — 点击切换白昼 / 深夜"
              onClick={() => handleHotspotClick("lamp")}
              onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("lamp")}
              {...bindHover("lamp")}
              className="cursor-pointer outline-none"
            >
              <Box3D
                cam={cam}
                x={1.24}
                y={0.44}
                z={1.48}
                dx={0.38}
                dy={0.38}
                dz={0.07}
                top={darkTop}
                front={darkLeft}
                right={darkRight}
                stroke={ink}
                strokeWidth={1.6}
              />
              {(() => {
                const [bX, bY] = project(1.43, 0.63, 1.55, cam);
                const [jX, jY] = project(1.22, 0.5, 2.34, cam);
                const [hX, hY] = project(1.76, 0.68, 2.74, cam);
                const lampS = lerp(0.95, 1.38, orbitT);
                return (
                  <g>
                    <line x1={bX} y1={bY} x2={jX} y2={jY} stroke={ink} strokeWidth={(4.6 * lampS).toFixed(1)} strokeLinecap="round" />
                    <line x1={jX} y1={jY} x2={hX} y2={hY} stroke={ink} strokeWidth={(4.2 * lampS).toFixed(1)} strokeLinecap="round" />
                    <circle cx={jX} cy={jY} r={(5.2 * lampS).toFixed(1)} fill={accent} stroke={ink} strokeWidth="1.8" />
                    <g transform={`translate(${hX.toFixed(1)}, ${hY.toFixed(1)}) scale(${lampS.toFixed(2)})`}>
                      <g
                        style={{
                          transform: `rotate(${isHover("lamp") ? -23 : -30}deg)`,
                          transition: "transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                        }}
                      >
                        <path
                          d="M-10,-12 L10,-12 L24,20 L-24,20 Z"
                          fill={isHover("lamp") ? accentLight : accent}
                          stroke={ink}
                          strokeWidth="1.9"
                          strokeLinejoin="round"
                        />
                        <ellipse cx="0" cy="20" rx="22" ry="6" fill={night ? "#ffe7b3" : faceTop} stroke={ink} strokeWidth="1.6" />
                        {night && <circle cx="0" cy="19" r="7" fill="#fff6d6" />}
                      </g>
                    </g>
                  </g>
                );
              })()}
            </g>

            {/* 3B. 3D MONITOR (`CanL.java` -> Rotates flat directly onto Scene 2's 392..768 Monitor!) */}
            <g
              role="button"
              tabIndex={0}
              aria-label="显示器 CanL.java — 点击进入文章"
              onClick={() => handleHotspotClick("monitor")}
              onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("monitor")}
              {...bindHover("monitor")}
              className="cursor-pointer outline-none"
            >
              <Box3D cam={cam} x={2.95} y={0.38} z={1.48} dx={0.63} dy={0.44} dz={0.05} top={faceTop} front={faceLeft} right={faceRight} stroke={ink} strokeWidth={1.5} />
              <Box3D cam={cam} x={3.17} y={0.44} z={1.53} dx={0.19} dy={0.14} dz={0.38} top={faceLeft} front={faceLeft} right={cutEdge} stroke={ink} strokeWidth={1.5} />
              <Box3D
                cam={cam}
                x={2.25}
                y={0.4}
                z={isHover("monitor") ? 1.92 : 1.86}
                dx={2.03}
                dy={0.12}
                dz={1.2}
                top={darkTop}
                front={darkLeft}
                right={darkRight}
                stroke={isHover("monitor") ? accent : ink}
                strokeWidth={isHover("monitor") ? 2.5 : 2.1}
              />
              {(() => {
                const zOff = isHover("monitor") ? 0.06 : 0;
                const screenPoly = polyPts(
                  [
                    [2.33, 0.525, 1.94 + zOff],
                    [4.2, 0.525, 1.94 + zOff],
                    [4.2, 0.525, 2.98 + zOff],
                    [2.33, 0.525, 2.98 + zOff],
                  ],
                  cam
                );
                const codeLines: { z: number; len: number; col: string; indent?: number }[] = [
                  { z: 2.8, len: 0.65, col: "#ff7a45" },
                  { z: 2.66, len: 1.05, col: "#f4f2ec" },
                  { z: 2.52, len: 1.25, col: "#93c5fd", indent: 0.14 },
                  { z: 2.38, len: 0.95, col: "#86efac", indent: 0.14 },
                  { z: 2.22, len: 0.72, col: "#ff7a45", indent: 0.14 },
                  { z: 2.08, len: 1.15, col: "#f4f2ec", indent: 0.24 },
                ];
                return (
                  <g>
                    <polygon points={screenPoly} fill={night ? "#0f131f" : "#1d1f24"} stroke={inkMuted} strokeWidth="1" />
                    {codeLines.map((cl, i) => {
                      const sx = 2.46 + (cl.indent ?? 0);
                      const [x1, y1] = project(sx, 0.53, cl.z + zOff, cam);
                      const [x2, y2] = project(sx + cl.len, 0.53, cl.z + zOff, cam);
                      return (
                        <line
                          key={i}
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={cl.col}
                          strokeWidth={(2.8 * lerp(1, 1.45, orbitT)).toFixed(1)}
                          strokeLinecap="round"
                        />
                      );
                    })}
                    {cursorBlink && (() => {
                      const [cx1, cy1] = project(3.9, 0.53, 2.05 + zOff, cam);
                      const [cx2, cy2] = project(3.9, 0.53, 2.16 + zOff, cam);
                      return <line x1={cx1} y1={cy1} x2={cx2} y2={cy2} stroke={accent} strokeWidth={(4 * lerp(1, 1.4, orbitT)).toFixed(1)} />;
                    })()}
                  </g>
                );
              })()}
            </g>

            {/* 3C. YELLOW STICKY NOTE ON MONITOR CORNER (Aligned 1:1 with Scene 2!) */}
            <g
              role="button"
              tabIndex={0}
              aria-label="便利贴 — 点击进入碎碎念"
              onClick={() => handleHotspotClick("sticky")}
              onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("sticky")}
              {...bindHover("sticky")}
              className="cursor-pointer outline-none"
            >
              {(() => {
                const lift = isHover("sticky") ? 0.08 : 0;
                return (
                  <>
                    <polygon
                      points={polyPts(
                        [
                          [3.94, 0.54, 1.76 + lift],
                          [4.34, 0.54, 1.76 + lift],
                          [4.34, 0.54, 2.16 + lift],
                          [3.94, 0.54, 2.16 + lift],
                        ],
                        cam
                      )}
                      fill={night ? "#efe0a8" : "#faeeb8"}
                      stroke={isHover("sticky") ? accent : ink}
                      strokeWidth="1.9"
                      strokeLinejoin="round"
                    />
                    <polygon
                      points={polyPts(
                        [
                          [4.22, 0.545, 1.76 + lift],
                          [4.34, 0.545, 1.88 + lift],
                          [4.22, 0.545, 1.88 + lift],
                        ],
                        cam
                      )}
                      fill={accent}
                      stroke={ink}
                      strokeWidth="1.2"
                    />
                  </>
                );
              })()}
            </g>

            {/* 3D. MINIMAL KEYBOARD BAR & WIRELESS MOUSE (Aligned 1:1 with Scene 2!) */}
            <Box3D
              cam={cam}
              x={2.56}
              y={1.06}
              z={1.485}
              dx={1.42}
              dy={0.36}
              dz={0.055}
              top={faceTop}
              front={faceLeft}
              right={faceRight}
              stroke={ink}
              strokeWidth={1.5}
            />
            <Box3D
              cam={cam}
              x={4.12}
              y={1.14}
              z={1.485}
              dx={0.22}
              dy={0.28}
              dz={0.06}
              top={faceTop}
              front={faceLeft}
              right={faceRight}
              stroke={ink}
              strokeWidth={1.45}
            />

            {/* 3F. 3-BOOK STACK ON RIGHT SIDE OF DESK (Aligned 1:1 with Scene 2's NOTES/SPRING/MYSQL Stack!) */}
            <g
              role="button"
              tabIndex={0}
              aria-label="书堆 — 点击进入学习笔记"
              onClick={() => handleHotspotClick("bookshelf")}
              onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("bookshelf")}
              {...bindHover("bookshelf")}
              className="cursor-pointer outline-none"
            >
              {/* Bottom Book: MYSQL · REDIS */}
              <Box3D cam={cam} x={4.68} y={0.76} z={1.48} dx={0.72} dy={0.56} dz={0.16} top={darkTop} front={darkRight} right={faceLeft} stroke={ink} strokeWidth={1.5} />
              {/* Middle Book: SPRING · SSM */}
              <Box3D cam={cam} x={4.72} y={0.78} z={1.64} dx={0.68} dy={0.52} dz={0.16} top={faceTop} front={faceTop} right={faceRight} stroke={ink} strokeWidth={1.5} />
              {/* Top Terracotta Book: NOTES (15) */}
              <Box3D
                cam={cam}
                x={4.75}
                y={0.8}
                z={isHover("bookshelf") ? 1.85 : 1.8}
                dx={0.66}
                dy={0.5}
                dz={0.17}
                top={accentLight}
                front={accent}
                right={faceTop}
                stroke={ink}
                strokeWidth={1.55}
              />
            </g>

            {/* 3G. DRAGGABLE ICED AMERICANO MUG */}
            <g
              onPointerDown={(e) => startPropDrag("mug", e)}
              {...bindHover("mug")}
              className={`touch-none ${draggingProp === "mug" ? "cursor-grabbing" : "cursor-grab"}`}
              transform={`translate(${mugPx.toFixed(1)}, ${mugPy.toFixed(1)}) scale(${lerp(1.0, 1.55, orbitT).toFixed(2)})`}
            >
              <circle cx="0" cy="-12" r="24" fill="transparent" />
              <path d="M11 -16 C20 -16 20 -4 11 -4" fill="none" stroke={ink} strokeWidth="2.6" />
              <path d="M-11 -20 L11 -20 L10 0 Q0 5 -10 0 Z" fill={faceTop} stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M2 -20 L11 -20 L10 0 L2 2 Z" fill={faceRight} stroke="none" />
              <ellipse cx="0" cy="-20" rx="11" ry="4.5" fill={faceTop} stroke={ink} strokeWidth="1.7" />
              <ellipse cx="0" cy="-20" rx="7.5" ry="2.6" fill="#2d211a" />
            </g>
          </g>
        </svg>

        {/* ================= LAYER 2: SEATED 0° FRONT-VIEW POV PAPER SKETCHBOOK DESK ================= */}
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          style={{
            opacity: povLayerOpacity,
            pointerEvents: animP > 0.75 ? "auto" : "none",
            visibility: povLayerOpacity < 0.01 ? "hidden" : "visible",
          }}
          className="absolute inset-0 w-full h-full overflow-visible"
        >
          <defs>
            <filter id="pov-paper-shadow" x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow
                dx="0"
                dy="10"
                stdDeviation="8"
                floodColor={night ? "#030408" : "#181816"}
                floodOpacity={night ? "0.45" : "0.09"}
              />
            </filter>
            <clipPath id="pov-win-clip">
              <rect x="64" y="96" width="212" height="270" rx="2" />
            </clipPath>
          </defs>

          {/* 1. LEFT WINDOW (Matching Scene 1's Sky, Clouds / Moon & Skyline) */}
          <g filter="url(#pov-paper-shadow)">
            <rect x="54" y="86" width="232" height="292" rx="4" fill={faceTop} stroke={ink} strokeWidth="2.4" />
            <rect x="64" y="96" width="212" height="270" fill={night ? "#0c1224" : "#eaf0f5"} stroke={ink} strokeWidth="1.8" />
            <g clipPath="url(#pov-win-clip)">
              <path
                d="M64 366 L64 295 Q115 268 168 286 Q220 264 276 290 L276 366 Z"
                fill={night ? "#162038" : "#dce3e9"}
                stroke={ink}
                strokeWidth="1.4"
              />
              <rect x="92" y="294" width="28" height="72" fill={faceTop} stroke={ink} strokeWidth="1.4" />
              <rect x="128" y="274" width="32" height="92" fill={faceLeft} stroke={ink} strokeWidth="1.4" />
              <rect x="172" y="302" width="26" height="64" fill={faceTop} stroke={ink} strokeWidth="1.4" />
              <rect x="210" y="286" width="30" height="80" fill={faceLeft} stroke={ink} strokeWidth="1.4" />
              {!night && (
                <g className="paper-cloud-a">
                  <path
                    d="M104 174 Q106 154 126 158 Q138 140 160 154 Q178 156 176 176 Z"
                    fill={faceTop}
                    stroke={ink}
                    strokeWidth="1.7"
                  />
                  <path
                    d="M196 226 Q198 214 212 216 Q220 206 234 215 Q244 216 242 228 Z"
                    fill={faceTop}
                    stroke={ink}
                    strokeWidth="1.5"
                  />
                </g>
              )}
              {night && (
                <g>
                  <path
                    d="M214 140 A20 20 0 1 0 234 166 A15 15 0 1 1 214 140 Z"
                    fill="#fde6b8"
                    stroke={ink}
                    strokeWidth="1.4"
                  />
                  {[
                    [112, 142],
                    [148, 166],
                    [180, 128],
                    [102, 206],
                  ].map(([sx, sy], i) => (
                    <circle
                      key={i}
                      cx={sx}
                      cy={sy}
                      r={i === 0 ? 2.8 : 2}
                      fill={i === 0 ? accent : "#fff4d6"}
                      className="window-star-fall"
                      style={{
                        animationDuration: `${7.8 + i * 1.2}s`,
                        animationDelay: `${-i * 2.2}s`,
                      }}
                    />
                  ))}
                </g>
              )}
            </g>
            <line x1="170" y1="96" x2="170" y2="366" stroke={ink} strokeWidth="2.4" />
            <line x1="64" y1="234" x2="276" y2="234" stroke={ink} strokeWidth="2.4" />
            <rect x="44" y="374" width="252" height="14" rx="3" fill={faceLeft} stroke={ink} strokeWidth="2.2" />
          </g>

          {/* 2. TOP-RIGHT MINIMAL ANALOG WALL CLOCK (Exact 1:1 continuation of Scene 1's Back-Wall Clock!) */}
          <g {...bindHover("clock")} className="cursor-default" filter="url(#pov-paper-shadow)">
            <circle cx="949" cy="197" r="76" fill="transparent" />
            <circle
              cx="949"
              cy="197"
              r="64"
              fill={faceTop}
              stroke={isHover("clock") ? accent : ink}
              strokeWidth={isHover("clock") ? "2.8" : "2.3"}
            />
            {[0, 3, 6, 9].map((q) => {
              const a = (q * 30 * Math.PI) / 180;
              return (
                <line
                  key={q}
                  x1={(949 + Math.sin(a) * 48).toFixed(1)}
                  y1={(197 - Math.cos(a) * 48).toFixed(1)}
                  x2={(949 + Math.sin(a) * 58).toFixed(1)}
                  y2={(197 - Math.cos(a) * 58).toFixed(1)}
                  stroke={ink}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              );
            })}
            <line
              x1="949"
              y1="197"
              x2={(949 + Math.sin(hourRad) * 32).toFixed(1)}
              y2={(197 - Math.cos(hourRad) * 32).toFixed(1)}
              stroke={ink}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <line
              x1="949"
              y1="197"
              x2={(949 + Math.sin(minRad) * 44).toFixed(1)}
              y2={(197 - Math.cos(minRad) * 44).toFixed(1)}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="949"
              y1="197"
              x2={(949 + Math.sin(secRad) * 49).toFixed(1)}
              y2={(197 - Math.cos(secRad) * 49).toFixed(1)}
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="949" cy="197" r="3.6" fill={accent} />
          </g>

          {/* 2B. WOVEN FLOOR RUG UNDER THE DESK (Matching Scene 1's Rug for 哈基米!) */}
          <g>
            <polygon
              points="296,634 864,634 944,708 216,708"
              fill={night ? "#191d2b" : "#ebe7dc"}
              stroke={ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="312,642 848,642 918,700 242,700"
              fill="url(#iso-hatch)"
              stroke={inkMuted}
              strokeWidth="1.2"
              strokeDasharray="5 5"
              strokeLinejoin="round"
            />
          </g>

          {/* 3. DESK SURFACE & TAPERED LEGS */}
          <g filter="url(#pov-paper-shadow)">
            <polygon points="150,572 174,572 164,698 142,698" fill={faceLeft} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="224,572 244,572 238,672 219,672" fill={faceRight} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="916,572 936,572 941,672 922,672" fill={faceRight} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="986,572 1010,572 1018,698 996,698" fill={faceLeft} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />

            <polygon points="160,466 1000,466 1068,554 92,554" fill={faceTop} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
            <rect x="92" y="554" width="976" height="20" rx="2" fill={faceLeft} stroke={ink} strokeWidth="2.4" />
            <rect x="92" y="554" width="976" height="20" fill="url(#iso-hatch)" opacity="0.7" pointerEvents="none" />

            <polygon points="324,492 836,492 862,542 298,542" fill={darkLeft} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          </g>

          {/* Nighttime Physically Aimed Lamp Cone on POV Desk (flush from exact -32° shade mouth -> angled down-right onto desk!) */}
          <g pointerEvents="none" style={{ opacity: night ? 1 : 0, transition: "opacity 450ms ease" }}>
            <polygon points="290,298 342,266 592,540 318,540" fill={accent} fillOpacity="0.14" />
            <polygon points="290,298 342,266 592,540 318,540" fill="url(#iso-hatch-accent)" opacity="0.58" />
            <ellipse cx="455" cy="526" rx="136" ry="20" fill={accent} fillOpacity="0.12" />
          </g>

          {/* 4. ARCHITECT DESK LAMP (Nods smoothly around joint on hover!) */}
          <g
            role="button"
            tabIndex={0}
            aria-label="台灯 — 点击切换白昼 / 深夜"
            onClick={() => handleHotspotClick("lamp")}
            onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("lamp")}
            {...bindHover("lamp")}
            className="cursor-pointer outline-none"
          >
            <rect x="172" y="218" width="176" height="292" fill="transparent" />
            <ellipse cx="222" cy="496" rx="34" ry="9" fill={darkTop} stroke={ink} strokeWidth="2.2" />
            <line x1="218" y1="492" x2="188" y2="348" stroke={ink} strokeWidth="6" strokeLinecap="round" />
            <line x1="218" y1="492" x2="188" y2="348" stroke={faceTop} strokeWidth="2" strokeLinecap="round" />
            <g
              style={{
                transform: isHover("lamp") ? "rotate(5.5deg)" : "rotate(0deg)",
                transformOrigin: "188px 348px",
                transition: "transform 280ms cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
            >
              <line x1="188" y1="348" x2="292" y2="254" stroke={ink} strokeWidth="5.4" strokeLinecap="round" />
              <g transform="translate(302, 260) rotate(-32)">
                <path
                  d="M-14,-20 L14,-20 L34,26 L-34,26 Z"
                  fill={isHover("lamp") ? accentLight : accent}
                  stroke={ink}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <ellipse cx="0" cy="26" rx="31" ry="8" fill={night ? "#ffe7b3" : faceTop} stroke={ink} strokeWidth="2" />
                {night && <circle cx="0" cy="24" r="9" fill="#fff6d6" />}
              </g>
            </g>
            <circle cx="188" cy="348" r="7" fill={isHover("lamp") ? accentLight : accent} stroke={ink} strokeWidth="2" />
          </g>

          {/* 5. HERO CENTER MONITOR (`CanL.java — Writing`) */}
          <g
            role="button"
            tabIndex={0}
            aria-label="显示器 CanL.java — 点击进入文章"
            onClick={() => handleHotspotClick("monitor")}
            onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("monitor")}
            {...bindHover("monitor")}
            className="cursor-pointer outline-none"
            style={{
              transform: isHover("monitor") ? "translateY(-5px)" : "translateY(0px)",
              transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <rect x="556" y="424" width="48" height="74" fill={faceLeft} stroke={ink} strokeWidth="2.2" />
            <polygon points="512,494 648,494 662,508 498,508" fill={faceTop} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
            <rect
              x="392"
              y="214"
              width="376"
              height="226"
              rx="11"
              fill={darkRight}
              stroke={isHover("monitor") ? accent : ink}
              strokeWidth={isHover("monitor") ? "3" : "2.6"}
            />
            <rect x="404" y="226" width="352" height="196" rx="5" fill={night ? "#0f131f" : "#1d1f24"} />
            <circle cx="422" cy="242" r="3.6" fill="#d9480f" />
            <circle cx="435" cy="242" r="3.6" fill="#e5b567" />
            <circle cx="448" cy="242" r="3.6" fill="#7fa887" />
            <text x="466" y="245.5" fill="rgba(244,242,236,0.48)" fontSize="10.5" fontFamily="ui-monospace, monospace">
              CanL.java — Writing
            </text>
            <line x1="404" y1="256" x2="756" y2="256" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="13.5">
              <text x="424" y="284" fill="#ff7a45">@RestController</text>
              <text x="424" y="307" fill="#f4f2ec">class CanLBlog &#123;</text>
              <text x="444" y="330" fill="#93c5fd">stack = &quot;Java · AI · Full-Stack&quot;;</text>
              <text x="444" y="352" fill="#86efac">city  = &quot;Chongqing · CQUT&quot;;</text>
              <text x="444" y="376" fill="#ff7a45">@GetMapping(&quot;/posts&quot;)</text>
              <text x="444" y="398" fill="#f4f2ec">return thoughts.handwritten();</text>
              <text x="424" y="414" fill="#f4f2ec">&#125;</text>
              {cursorBlink && <rect x="442" y="402" width="7.5" height="13" rx="1" fill={accent} />}
            </g>
          </g>

          {/* 6. YELLOW STICKY NOTE */}
          <g
            role="button"
            tabIndex={0}
            aria-label="便利贴 — 点击进入碎碎念"
            onClick={() => handleHotspotClick("sticky")}
            onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("sticky")}
            {...bindHover("sticky")}
            className="cursor-pointer outline-none"
            style={{
              transform: isHover("sticky") ? "translate(2px, -5px) rotate(-2deg)" : "rotate(3deg)",
              transformOrigin: "742px 426px",
              transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <path
              d="M708 386 L774 386 L774 440 L758 456 L708 456 Z"
              fill={night ? "#efe0a8" : "#faeeb8"}
              stroke={isHover("sticky") ? accent : ink}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <polygon points="758,440 774,440 758,456" fill={accent} stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
            <text x="741" y="414" textAnchor="middle" fill="#181816" fontSize="13" fontWeight="600">
              碎碎念
            </text>
            <line x1="720" y1="428" x2="760" y2="428" stroke="#181816" strokeOpacity="0.35" strokeWidth="1.5" />
            <line x1="720" y1="438" x2="748" y2="438" stroke="#181816" strokeOpacity="0.35" strokeWidth="1.5" />
          </g>

          {/* 7. MINIMAL KEYBOARD & SCULPTED 3D WIRELESS MOUSE ON FELT MAT */}
          <g>
            <polygon points="456,506 704,506 714,536 446,536" fill={faceTop} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            <rect x="446" y="536" width="268" height="7" fill={faceRight} stroke={ink} strokeWidth="1.8" />
            <rect x="462" y="511" width="16" height="6" rx="1" fill={accent} stroke={ink} strokeWidth="1" />
            <rect x="676" y="523" width="24" height="7" rx="1" fill={accent} stroke={ink} strokeWidth="1" />
            <line x1="484" y1="514" x2="696" y2="514" stroke={inkMuted} strokeWidth="2.2" strokeDasharray="12 5" />
            <line x1="458" y1="523" x2="670" y2="523" stroke={inkMuted} strokeWidth="2.2" strokeDasharray="13 5" />
            <line x1="490" y1="531" x2="646" y2="531" stroke={inkMuted} strokeWidth="2.2" />
            {/* Sculpted 3D Ergonomic Wireless Mouse */}
            <g>
              {/* Ground Contact Shadow */}
              <ellipse cx="760" cy="536" rx="21" ry="5.5" fill="#000000" fillOpacity="0.28" />
              {/* 3D Lower Base & Shaded Side Wall */}
              <path
                d="M737 526 L737 531 C737 537 746 540 758 540 C770 540 779 537 779 531 L779 526 Z"
                fill={faceRight}
                stroke={ink}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Ergonomic Domed Top Shell */}
              <path
                d="M737 526 C737 510 746 504 758 504 C770 504 779 510 779 526 C779 532 770 535 758 535 C746 535 737 532 737 526 Z"
                fill={faceTop}
                stroke={ink}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Subtle Right-Flank Shading for 3D Volume */}
              <path
                d="M764 505.5 C773 508 778 515 778 526 C778 531 771 534 762 534.5 C769 531 772 524 771 516 C770 511 768 507.5 764 505.5 Z"
                fill={faceLeft}
                stroke="none"
              />
              {/* Left / Right Click Seam & Palm Contour */}
              <path d="M740 520 Q758 523 776 520" fill="none" stroke={inkMuted} strokeWidth="1.4" />
              <line x1="758" y1="504.5" x2="758" y2="521" stroke={ink} strokeWidth="1.5" />
              {/* Terracotta Scroll Wheel */}
              <rect x="756" y="507.5" width="4" height="8.5" rx="2" fill={accent} stroke={ink} strokeWidth="1.2" />
            </g>
          </g>

          {/* 9. RIGHT STACK OF 3 BOOKS (Exact 1:1 continuation of Scene 1's 3-Book Stack!) */}
          <g
            role="button"
            tabIndex={0}
            aria-label="书堆 — 点击进入学习笔记"
            onClick={() => handleHotspotClick("bookshelf")}
            onKeyDown={(e) => e.key === "Enter" && handleHotspotClick("bookshelf")}
            {...bindHover("bookshelf")}
            className="cursor-pointer outline-none"
          >
            <g>
              <polygon points="846,482 990,482 1004,468 860,468" fill={darkTop} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
              <rect x="846" y="482" width="144" height="28" fill={darkRight} stroke={ink} strokeWidth="2.2" />
              <polygon points="990,482 1004,468 1004,496 990,510" fill={faceLeft} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
              <text x="918" y="500" textAnchor="middle" fill="#ece9df" fontSize="10" fontFamily="ui-monospace, monospace" letterSpacing="0.08em">
                MYSQL · REDIS
              </text>
            </g>
            <g
              style={{
                transform: isHover("bookshelf") ? "translate(-4px, -3px)" : "translate(0, 0)",
                transition: "transform 220ms ease",
              }}
            >
              <polygon points="854,454 992,454 1006,440 868,440" fill={faceTop} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
              <rect x="854" y="454" width="138" height="28" fill={faceTop} stroke={ink} strokeWidth="2.2" />
              <polygon points="992,454 1006,440 1006,468 992,482" fill={faceRight} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
              <text x="923" y="472" textAnchor="middle" fill={ink} fontSize="10" fontFamily="ui-monospace, monospace" letterSpacing="0.08em">
                SPRING · SSM
              </text>
            </g>
            <g
              style={{
                transform: isHover("bookshelf") ? "translate(5px, -8px)" : "translate(0, 0)",
                transition: "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <polygon points="862,424 996,424 1010,410 876,410" fill={accentLight} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
              <rect x="862" y="424" width="134" height="30" fill={accent} stroke={ink} strokeWidth="2.2" />
              <polygon points="996,424 1010,410 1010,440 996,454" fill={faceTop} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
              <text x="929" y="443" textAnchor="middle" fill="#fffaf5" fontSize="10.5" fontWeight="600" fontFamily="ui-monospace, monospace" letterSpacing="0.08em">
                NOTES (15)
              </text>
            </g>
          </g>

          {/* 10. DRAGGABLE ICED AMERICANO MUG */}
          <g
            onPointerDown={(e) => startPropDrag("mug", e)}
            {...bindHover("mug")}
            className={`touch-none ${draggingProp === "mug" ? "cursor-grabbing" : "cursor-grab"}`}
            transform={`translate(${povMugPos.x.toFixed(1)}, ${povMugPos.y.toFixed(1)})`}
          >
            <circle cx="0" cy="-16" r="32" fill="transparent" />
            <ellipse cx="1" cy="4" rx="18" ry="4.5" fill="#000000" fillOpacity="0.18" />
            <path d="M18 -26 C32 -26 32 -8 18 -8" fill="none" stroke={ink} strokeWidth="3.2" />
            <path d="M-18 -34 L18 -34 L16 0 Q0 7 -16 0 Z" fill={faceTop} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M4 -34 L18 -34 L16 0 L4 3 Z" fill={faceRight} stroke="none" />
            <ellipse cx="0" cy="-34" rx="18" ry="6" fill={faceTop} stroke={ink} strokeWidth="2" />
            <ellipse cx="0" cy="-34" rx="12.5" ry="3.6" fill="#2d211a" />
          </g>

          {/* 11. AUTONOMOUS & DRAGGABLE FLOOR CAT UNDER THE DESK (Same little cat from Scene 1!) */}
          {(() => {
            const povCatX = povCatDrag.active ? povCatDrag.x : 320 + ((cat.x - 1.2) / 4.0) * 520;
            const povCatY = povCatDrag.active ? povCatDrag.y : 668 - Math.max(0, cat.z - 0.02) * 140;
            return (
              <g
                role="button"
                tabIndex={0}
                aria-label="哈基米 — 可拎起拖动或点击抚摸"
                onPointerDown={(e) => startPropDrag("cat", e)}
                {...bindHover("cat")}
                className={`touch-none outline-none ${cat.mode === "held" ? "cursor-grabbing" : "cursor-grab"}`}
                transform={`translate(${povCatX.toFixed(1)}, ${povCatY.toFixed(1)}) scale(1.24)`}
              >
                <rect x="-42" y="-38" width="94" height="68" fill="transparent" />
                <ellipse
                  cx="0"
                  cy={cat.mode === "held" ? "26" : "9"}
                  rx={cat.mode === "held" ? "16" : "26"}
                  ry="6.5"
                  fill={ink}
                  fillOpacity={cat.mode === "held" ? "0.1" : "0.14"}
                />
                <g transform={`scale(${cat.dir}, 1)`}>
                  <path
                    d="M-24 0 Q-38 -5 -36 -20 Q-34 -28 -26 -26"
                    fill="none"
                    stroke={ink}
                    strokeWidth="5"
                    strokeLinecap="round"
                    className={cat.mode === "purr" || cat.mode === "held" ? "paper-tail-fast" : "paper-tail-slow"}
                    style={{ transformOrigin: "-24px 0px" }}
                  />
                  <path
                    d="M-24 0 Q-38 -5 -36 -20 Q-34 -28 -26 -26"
                    fill="none"
                    stroke={faceTop}
                    strokeWidth="2"
                    strokeLinecap="round"
                    className={cat.mode === "purr" || cat.mode === "held" ? "paper-tail-fast" : "paper-tail-slow"}
                    style={{ transformOrigin: "-24px 0px" }}
                  />
                  {cat.mode === "walk" || cat.mode === "held" ? (
                    <g transform={`translate(0, ${cat.mode === "held" ? "2" : (-Math.abs(cat.step) * 2).toFixed(1)})`}>
                      <line x1="-16" y1="4" x2={(-16 + (cat.mode === "held" ? -3 : cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                      <line x1="-7" y1="4" x2={(-7 + (cat.mode === "held" ? 2 : -cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                      <line x1="9" y1="4" x2={(9 + (cat.mode === "held" ? -2 : cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                      <line x1="16" y1="4" x2={(16 + (cat.mode === "held" ? 3 : -cat.step * 6)).toFixed(1)} y2={cat.mode === "held" ? "19" : "15"} stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
                      <rect x="-25" y="-14" width="46" height="20" rx="10" fill={faceTop} stroke={ink} strokeWidth="2.1" />
                      <path d="M10 -8 L12 -26 L20 -18 L28 -18 L35 -26 L36 -8 C36 2 10 4 10 -8 Z" fill={faceTop} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
                      <circle cx="19" cy="-11" r="1.9" fill={ink} />
                      <circle cx="28" cy="-11" r="1.9" fill={ink} />
                      <circle cx="24" cy="-7" r="1.6" fill={accent} />
                    </g>
                  ) : (
                    <g>
                      <path d="M-26 8 C-24 -14 2 -22 20 -14 C32 -8 36 4 30 12 L-22 12 Z" fill={faceTop} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
                      <path d="M4 4 L3 -14 L13 -6 L22 -6 L30 -15 L31 4 C31 12 4 14 4 4 Z" fill={faceTop} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
                      {cat.mode === "purr" || isHover("cat") ? (
                        <>
                          <path d="M10 -1 Q13 -5 16 -1" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
                          <path d="M20 -1 Q23 -5 26 -1" fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
                        </>
                      ) : (
                        <>
                          <path d="M10 -1 Q13 2 16 -1" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
                          <path d="M20 -1 Q23 2 26 -1" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
                        </>
                      )}
                      <circle cx="18" cy="3" r="1.6" fill={accent} />
                    </g>
                  )}
                </g>
                {(cat.mode === "sleep" || cat.mode === "purr") && (
                  <text
                    x="0"
                    y="-24"
                    textAnchor="middle"
                    fill={cat.mode === "purr" ? accent : inkMuted}
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="ui-monospace, monospace"
                  >
                    {cat.mode === "purr" ? "purr~" : "zzz"}
                  </text>
                )}
              </g>
            );
          })()}
        </svg>
      </div>

      {/* ================= FULL-VIEWPORT PAPER AIRPLANE OVERLAY (LEAD FLIGHT + FREE THROW!) ================= */}
      <svg
        aria-label="可全屏飞行与领航转场的纸飞机"
        className="pointer-events-none fixed inset-0 w-full h-full z-[35] overflow-visible"
      >
        {/* Choreographed Lead Flight during 3 -> 2 One-Flick Orbit (Crisp, zero boil jitter!) */}
        <g style={{ display: isTransitioning ? "inline" : "none" }}>
          <polyline
            ref={flightTrailPolyRef}
            points=""
            fill="none"
            stroke={accent}
            strokeWidth="2.3"
            strokeDasharray="7 8"
            strokeLinecap="round"
            opacity="0"
          />
          <g ref={flightPlaneGroupRef}>
            <polygon points="-20,-10 24,0 -11,1" fill={faceTop} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="-20,11 24,0 -11,1" fill={faceRight} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
            <line x1="-11" y1="1" x2="23" y2="0" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>

        {/* Free-Play Draggable & Throwable Paper Airplane at Rest */}
        <g style={{ display: isTransitioning ? "none" : "inline" }}>
          {planeTrail.length > 1 && (
            <polyline
              points={planeTrail.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ")}
              fill="none"
              stroke={accent}
              strokeWidth="2.2"
              strokeDasharray="6 7"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}
          <g
            onPointerDown={(e) => startPropDrag("plane", e)}
            {...bindHover("plane")}
            className={`pointer-events-auto touch-none ${draggingProp === "plane" ? "cursor-grabbing" : "cursor-grab"}`}
            transform={`translate(${planePos.x.toFixed(1)}, ${planePos.y.toFixed(1)}) rotate(${planePos.angle.toFixed(
              1
            )}) scale(${planePos.scale.toFixed(2)})`}
          >
            <circle cx="0" cy="0" r="32" fill="transparent" />
            <polygon points="-20,-10 24,0 -11,1" fill={faceTop} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="-20,11 24,0 -11,1" fill={faceRight} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
            <line x1="-11" y1="1" x2="23" y2="0" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
          </g>
        </g>
      </svg>

      {/* ================= CLEAN MINIMAL TOP HEADER ================= */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-30 px-6 sm:px-10 pt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => handleHotspotClick("about")}
          aria-label="关于 CanL"
          title="关于我"
          className="pointer-events-auto cursor-pointer group focus:outline-none"
        >
          <span className="font-wordmark text-3xl sm:text-4xl leading-none tracking-wide group-hover:opacity-75 transition-opacity">
            Can<span className="italic">L</span>
            <span className="text-[#d9480f]">.</span>
          </span>
        </button>
        <div className="pointer-events-auto flex items-center">
          <DayNightToggle />
        </div>
      </header>

      {/* Quiet Right-Edge Camera View Switcher (01 Isometric Room ↔ 02 Front POV Desk) */}
      <aside className="fixed right-5 sm:right-8 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => triggerScene("room")}
          title="30° 微缩房间"
          className={`text-[10px] font-mono tracking-widest transition-opacity cursor-pointer ${
            targetScene === "room" ? "opacity-90 text-[#d9480f] font-semibold" : "opacity-35 hover:opacity-75"
          }`}
        >
          01
        </button>
        <div className="relative w-[2px] h-14 rounded-full overflow-hidden" style={{ backgroundColor: inkMuted }}>
          <div
            ref={progressBarRef}
            style={{
              backgroundColor: accent,
              transformOrigin: "top center",
              transform: "scaleY(0.14)",
            }}
            className="w-full h-full rounded-full"
          />
        </div>
        <button
          type="button"
          onClick={() => triggerScene("desk")}
          title="书桌主视角"
          className={`text-[10px] font-mono tracking-widest transition-opacity cursor-pointer ${
            targetScene === "desk" ? "opacity-90 text-[#d9480f] font-semibold" : "opacity-35 hover:opacity-75"
          }`}
        >
          02
        </button>
      </aside>

      {/* Subtle Bottom-Right One-Flick Camera Cue */}
      <button
        type="button"
        onClick={() => triggerScene(targetScene === "room" ? "desk" : "room")}
        className="fixed right-6 sm:right-10 bottom-6 z-30 font-mono text-[10.5px] tracking-[0.14em] uppercase opacity-45 hover:opacity-90 transition-opacity cursor-pointer flex items-center gap-1.5"
      >
        <span>{targetScene === "room" ? "SCROLL · 转入书桌" : "BACK · 退回房间"}</span>
        <span className="text-[#d9480f]">{targetScene === "room" ? "↓" : "↑"}</span>
      </button>

      {/* Minimal Cursor Label (Clock shows live time; interactive props show only a quiet short name) */}
      {hovered && hovered.label && !zoomState.active && !draggingProp && !isTransitioning && (
        <div
          style={{
            transform: `translate3d(${hovered.x + 16}px, ${hovered.y - 14}px, 0)`,
            backgroundColor: faceTop,
            borderColor: ink,
            color: ink,
            boxShadow: night ? "3px 3px 0px rgba(0,0,0,0.6)" : "3px 3px 0px rgba(24,24,22,0.12)",
          }}
          className={`pointer-events-none fixed top-0 left-0 z-50 rounded-lg border-[1.4px] ${
            hovered.id === "clock" ? "px-3.5 py-2" : "px-2.5 py-1"
          }`}
        >
          {hovered.id === "clock" ? (
            <>
              <div className="font-mono text-base font-semibold tabular-nums tracking-wider">
                {String(nowTime.h).padStart(2, "0")}:{String(nowTime.m).padStart(2, "0")}:
                {String(nowTime.s).padStart(2, "0")}
              </div>
              <div className="font-mono text-[10px] text-[#d9480f] mt-0.5 tabular-nums">
                CHONGQING · {nowTime.dateStr}
              </div>
            </>
          ) : (
            <div className="text-[11px] font-medium tracking-wide">{hovered.label}</div>
          )}
        </div>
      )}

      {/* Smooth Camera-Zoom Wash Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 transition-opacity duration-350 ease-out"
        style={{
          opacity: zoomState.active ? 1 : 0,
          backgroundColor: night ? "#12151e" : "#f7f7f5",
        }}
      />
    </main>
  );
}

export default IsometricRoom;
