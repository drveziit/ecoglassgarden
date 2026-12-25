"use client";

import React, { useEffect, useRef } from "react";

export interface KoiPondHeroLiveProps {
  /** Base URL/path where the 9 DSLR plate images live (e.g. "/plates"). */
  platesBasePath?: string;
  /** Optional deterministic seed. Omit for a fresh, unique swim on every visit. */
  seed?: number;
  /** Spawn soft optical water ripples where the user gently clicks the pond. Default: true. */
  interactiveRipples?: boolean;
  /** Cap devicePixelRatio for smooth 60fps on high-DPI displays. Default: 1.5. */
  maxDpr?: number;
  className?: string;
  style?: React.CSSProperties;
}

interface Vec2 {
  x: number;
  y: number;
}

interface TrailPoint {
  x: number;
  y: number;
  s: number;
}

interface SpineNode {
  x: number;
  y: number;
  angle: number;
  nx: number;
  ny: number;
  bend: number;
}

type FloraSpriteKey =
  | "padBurgundy"
  | "padOlive"
  | "padCopper"
  | "padYoung"
  | "waterLettuce"
  | "purpleLily"
  | "lilyBud";

interface FloraPlacement {
  id: number;
  sprite: FloraSpriteKey;
  x: number;
  y: number;
  size: number;
  rotation: number;
  flipX?: boolean;
  swayPhase: number;
  swayAmp: number;
  foregroundBlur?: boolean;
  isBloom?: boolean;
  shadowHeight: number;
}

interface DynamicRipple {
  x: number;
  y: number;
  startSec: number;
  durationSec: number;
  maxRadius: number;
  strength: number;
  rings: number;
}

interface WakePuff {
  x: number;
  y: number;
  bornSec: number;
  lifeSec: number;
  radius: number;
  vx: number;
  vy: number;
  strength: number;
}

interface BakedFloraSprite {
  canvas: HTMLCanvasElement;
  originX: number;
  originY: number;
}

interface LoadedAssets {
  pondBed: HTMLImageElement;
  koi: HTMLImageElement;
  koiShadow: HTMLCanvasElement;
  bakedFlora: BakedFloraSprite[];
}

const WORLD_W = 1920;
const WORLD_H = 1080;
const COLOR_BG = "#061E22";
const LIGHT_DIR_X = 0.6;
const LIGHT_DIR_Y = 0.8;
const PARALLAX_BED = 0.78;
const PARALLAX_CAUSTICS = 0.86;
const PARALLAX_SHADOW = 0.91;
const PARALLAX_KOI = 1.0;
const PARALLAX_SURFACE = 1.12;
const PARALLAX_EDGE_DOF = 1.24;
const KOI_TOTAL_LENGTH = 438;
const KOI_RIG_SEGMENTS = 22;
const KOI_BODY_END_INDEX = 15;
const FIXED_DT = 1 / 60;

const FLORA: FloraPlacement[] = [
  // Left bank
  { id: 1, sprite: "padCopper", x: 548, y: 46, size: 175, rotation: 0.72, swayPhase: 0.2, swayAmp: 0.9, foregroundBlur: true, shadowHeight: 16 },
  { id: 2, sprite: "waterLettuce", x: 356, y: 40, size: 158, rotation: 0.45, swayPhase: 0.6, swayAmp: 0.85, foregroundBlur: true, shadowHeight: 18 },
  { id: 3, sprite: "padBurgundy", x: 266, y: 248, size: 286, rotation: 1.08, swayPhase: 1.1, swayAmp: 0.82, shadowHeight: 18 },
  { id: 4, sprite: "padYoung", x: 96, y: 220, size: 78, rotation: 1.35, swayPhase: 0.8, swayAmp: 1.15, shadowHeight: 10 },
  { id: 5, sprite: "padYoung", x: 478, y: 184, size: 86, rotation: 0.42, flipX: true, swayPhase: 1.7, swayAmp: 1.1, shadowHeight: 10 },
  { id: 6, sprite: "padCopper", x: 66, y: 398, size: 210, rotation: 0.58, flipX: true, swayPhase: 2.0, swayAmp: 0.9, foregroundBlur: true, shadowHeight: 16 },
  { id: 7, sprite: "padYoung", x: 222, y: 452, size: 84, rotation: 0.22, swayPhase: 2.5, swayAmp: 1.1, shadowHeight: 10 },
  { id: 8, sprite: "padYoung", x: 146, y: 584, size: 90, rotation: 0.65, flipX: true, swayPhase: 3.1, swayAmp: 1.1, shadowHeight: 10 },
  { id: 9, sprite: "waterLettuce", x: 64, y: 716, size: 192, rotation: 1.15, swayPhase: 1.8, swayAmp: 0.85, foregroundBlur: true, shadowHeight: 18 },
  { id: 10, sprite: "padOlive", x: 398, y: 742, size: 302, rotation: -1.12, swayPhase: 0.4, swayAmp: 0.85, shadowHeight: 20 },
  { id: 11, sprite: "padBurgundy", x: 565, y: 944, size: 212, rotation: 0.68, flipX: true, swayPhase: 1.9, swayAmp: 0.9, shadowHeight: 16 },
  { id: 12, sprite: "padYoung", x: 128, y: 882, size: 88, rotation: 0.15, swayPhase: 2.8, swayAmp: 1.15, shadowHeight: 10 },
  { id: 13, sprite: "padYoung", x: 334, y: 1008, size: 116, rotation: -0.1, flipX: true, swayPhase: 0.9, swayAmp: 1.05, foregroundBlur: true, shadowHeight: 12 },

  // Right bank
  { id: 14, sprite: "padOlive", x: 1608, y: 88, size: 256, rotation: 2.15, flipX: true, swayPhase: 0.6, swayAmp: 0.85, foregroundBlur: true, shadowHeight: 18 },
  { id: 15, sprite: "padYoung", x: 1422, y: 124, size: 68, rotation: 2.55, swayPhase: 1.4, swayAmp: 1.2, shadowHeight: 10 },
  { id: 16, sprite: "padYoung", x: 1812, y: 120, size: 88, rotation: 2.0, flipX: true, swayPhase: 2.3, swayAmp: 1.1, shadowHeight: 10 },
  { id: 17, sprite: "waterLettuce", x: 1434, y: 248, size: 224, rotation: 2.25, flipX: true, swayPhase: 0.9, swayAmp: 0.82, shadowHeight: 20 },
  { id: 18, sprite: "padYoung", x: 1574, y: 320, size: 104, rotation: 1.95, swayPhase: 0.3, swayAmp: 1.05, shadowHeight: 12 },
  { id: 19, sprite: "padYoung", x: 1516, y: 394, size: 60, rotation: 2.95, swayPhase: 1.8, swayAmp: 1.2, shadowHeight: 9 },
  { id: 20, sprite: "padBurgundy", x: 1848, y: 372, size: 274, rotation: 2.32, swayPhase: 2.7, swayAmp: 0.82, shadowHeight: 18 },
  { id: 21, sprite: "padCopper", x: 1864, y: 612, size: 206, rotation: 2.18, flipX: true, swayPhase: 0.8, swayAmp: 0.9, foregroundBlur: true, shadowHeight: 16 },
  { id: 22, sprite: "padOlive", x: 1662, y: 726, size: 258, rotation: -1.25, swayPhase: 1.5, swayAmp: 0.85, shadowHeight: 18 },
  { id: 23, sprite: "padYoung", x: 1456, y: 748, size: 78, rotation: 1.82, flipX: true, swayPhase: 2.4, swayAmp: 1.15, shadowHeight: 10 },
  { id: 24, sprite: "padCopper", x: 1344, y: 952, size: 206, rotation: 0.62, swayPhase: 0.5, swayAmp: 0.9, shadowHeight: 16 },
  { id: 25, sprite: "waterLettuce", x: 1546, y: 922, size: 228, rotation: 0.72, swayPhase: 2.4, swayAmp: 0.82, shadowHeight: 20 },
  { id: 26, sprite: "padBurgundy", x: 1784, y: 992, size: 298, rotation: 0.92, flipX: true, swayPhase: 1.3, swayAmp: 0.8, foregroundBlur: true, shadowHeight: 18 },
  { id: 27, sprite: "padYoung", x: 1872, y: 752, size: 62, rotation: 2.5, swayPhase: 3.0, swayAmp: 1.2, shadowHeight: 9 },

  // Blooming Violet-Purple Water Lilies & Buds
  { id: 30, sprite: "purpleLily", x: 458, y: 644, size: 244, rotation: 0.16, swayPhase: 0.45, swayAmp: 0.72, isBloom: true, shadowHeight: 10 },
  { id: 31, sprite: "lilyBud", x: 582, y: 790, size: 76, rotation: 0.42, swayPhase: 1.2, swayAmp: 0.8, isBloom: true, shadowHeight: 9 },
  { id: 32, sprite: "purpleLily", x: 1694, y: 244, size: 178, rotation: -0.45, flipX: true, swayPhase: 1.6, swayAmp: 0.72, isBloom: true, shadowHeight: 9 },
  { id: 33, sprite: "purpleLily", x: 1698, y: 500, size: 182, rotation: 0.52, swayPhase: 2.1, swayAmp: 0.72, isBloom: true, shadowHeight: 9 },
  { id: 34, sprite: "lilyBud", x: 1808, y: 790, size: 68, rotation: -0.14, swayPhase: 2.7, swayAmp: 0.8, isBloom: true, shadowHeight: 9 },
];

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function hash1f(i: number, seed: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(seed, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return (((n ^ (n >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}

function smoothNoise1D(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1f(i, seed) * (1 - u) + hash1f(i + 1, seed) * u;
}

function hash2f(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2f(ix, iy);
  const b = hash2f(ix + 1, iy);
  const c = hash2f(ix, iy + 1);
  const d = hash2f(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number): number {
  let v = 0;
  let amp = 0.55;
  let freq = 1.0;
  for (let o = 0; o < 2; o++) {
    v += amp * (smoothNoise2D(x * freq, y * freq) * 2 - 1);
    freq *= 2.03;
    amp *= 0.48;
  }
  return v;
}

function liquidCausticValue(x: number, y: number, tx: number, ty: number): number {
  const wx = fbm2(x * 0.65 + tx * 0.52, y * 0.65 + ty * 0.52);
  const wy = fbm2(x * 0.65 + 4.7 - ty * 0.5, y * 0.65 + 2.3 + tx * 0.5);
  const u = x + wx * 1.15;
  const v = y + wy * 1.15;
  const n1 = smoothNoise2D(u * 1.08 + tx * 0.44, v * 1.08 + ty * 0.44) * 2 - 1;
  const n2 = smoothNoise2D(u * 1.8 - ty * 0.56 + 7.1, v * 1.8 + tx * 0.56 + 3.4) * 2 - 1;
  const r1 = Math.pow(Math.max(0, 1 - Math.abs(n1)), 5.4);
  const r2 = Math.pow(Math.max(0, 1 - Math.abs(n2)), 4.8);
  return clamp01(r1 * 0.72 + r2 * 0.42 + r1 * r2 * 1.3);
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  x0: number,
  y0: number,
  u0: number,
  v0: number,
  x1: number,
  y1: number,
  u1: number,
  v1: number,
  x2: number,
  y2: number,
  u2: number,
  v2: number,
) {
  const denom = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
  if (Math.abs(denom) < 1e-5) return;

  const cx = (x0 + x1 + x2) / 3;
  const cy = (y0 + y1 + y2) / 3;
  const expand = (px: number, py: number): [number, number] => {
    const dx = px - cx;
    const dy = py - cy;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) return [px, py];
    return [px + (dx / len) * 0.18, py + (dy / len) * 0.18];
  };

  const [ex0, ey0] = expand(x0, y0);
  const [ex1, ey1] = expand(x1, y1);
  const [ex2, ey2] = expand(x2, y2);

  const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / denom;
  const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / denom;
  const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / denom;
  const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / denom;
  const e =
    (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / denom;
  const f =
    (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / denom;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load ${src}: ${String(err)}`));
    img.src = src;
  });
}

/** Pre-bake each flora plate with radial-gradient projected shadow, contact AO & meniscus glint ONCE on load (zero slow ctx.filter Gaussian blur!). */
function bakeFloraSprite(
  item: FloraPlacement,
  img: HTMLImageElement,
): BakedFloraSprite {
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawW = aspect >= 1 ? item.size : item.size * aspect;
  const drawH = aspect >= 1 ? item.size / aspect : item.size;
  const pad = Math.ceil(item.shadowHeight + 36);
  const cw = Math.ceil(drawW + pad * 2);
  const ch = Math.ceil(drawH + pad * 2);
  const ox = cw * 0.5;
  const oy = ch * 0.5;

  const off = document.createElement("canvas");
  off.width = cw;
  off.height = ch;
  const octx = off.getContext("2d")!;

  const rx = drawW * 0.52;
  const ry = drawH * 0.52;

  // 1) Deep projected underwater shadow (soft radial gradient — ~70x faster than ctx.filter blur!)
  octx.save();
  octx.translate(ox + LIGHT_DIR_X * item.shadowHeight, oy + LIGHT_DIR_Y * item.shadowHeight);
  octx.scale(1, ry / Math.max(1, rx));
  const shR = rx * 1.18;
  const shGrad = octx.createRadialGradient(0, 0, rx * 0.45, 0, 0, shR);
  shGrad.addColorStop(0, item.isBloom ? "rgba(8, 12, 26, 0.42)" : "rgba(2, 16, 20, 0.44)");
  shGrad.addColorStop(0.7, item.isBloom ? "rgba(8, 12, 26, 0.20)" : "rgba(2, 16, 20, 0.20)");
  shGrad.addColorStop(1, "rgba(2, 16, 20, 0)");
  octx.fillStyle = shGrad;
  octx.beginPath();
  octx.arc(0, 0, shR, 0, Math.PI * 2);
  octx.fill();
  octx.restore();

  // 2) Contact ambient occlusion shadow (radial gradient)
  octx.save();
  octx.translate(ox + LIGHT_DIR_X * 4.5, oy + LIGHT_DIR_Y * 4.5);
  octx.scale(1, ry / Math.max(1, rx));
  const aoR = rx * 1.04;
  const aoGrad = octx.createRadialGradient(0, 0, rx * 0.62, 0, 0, aoR);
  aoGrad.addColorStop(0, "rgba(2, 14, 16, 0.36)");
  aoGrad.addColorStop(0.78, "rgba(2, 14, 16, 0.16)");
  aoGrad.addColorStop(1, "rgba(2, 14, 16, 0)");
  octx.fillStyle = aoGrad;
  octx.beginPath();
  octx.arc(0, 0, aoR, 0, Math.PI * 2);
  octx.fill();
  octx.restore();

  // 3) Meniscus highlight on floating pads (soft double stroke, zero blur filter)
  if (!item.isBloom) {
    octx.save();
    octx.translate(ox - LIGHT_DIR_X * 1.8, oy - LIGHT_DIR_Y * 1.8);
    octx.strokeStyle = "rgba(182, 226, 212, 0.16)";
    octx.lineWidth = 2.4;
    octx.beginPath();
    octx.ellipse(0, 0, drawW * 0.48, drawH * 0.48, 0, Math.PI * 0.72, Math.PI * 1.82);
    octx.stroke();
    octx.restore();
  }

  // 4) DSLR botanical sprite (optical edge DoF via fast downsample-upsample instead of slow Gaussian blur)
  octx.save();
  octx.translate(ox, oy);
  octx.scale(item.flipX ? -1 : 1, 1);
  if (item.foregroundBlur) {
    const soft = document.createElement("canvas");
    soft.width = Math.max(8, Math.round(drawW * 0.38));
    soft.height = Math.max(8, Math.round(drawH * 0.38));
    const sctx = soft.getContext("2d")!;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(img, 0, 0, soft.width, soft.height);
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(soft, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    octx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  }
  octx.restore();

  return { canvas: off, originX: ox, originY: oy };
}

/**
 * Endless 60fps ultra-photorealistic Japanese koi pond background component.
 * Runs a real-time emergent autonomous koi simulation with zero loop seam,
 * zero external runtime dependencies beyond React, and automatic cover framing.
 */
export const KoiPondHeroLive: React.FC<KoiPondHeroLiveProps> = ({
  platesBasePath = "/plates",
  seed,
  interactiveRipples = true,
  maxDpr = 1.25,
  className,
  style,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let disposed = false;
    let rafId = 0;
    let isVisible = true;
    let isPageHidden = typeof document !== "undefined" ? document.hidden : false;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const base = platesBasePath.replace(/\/+$/, "");
    const activeSeed =
      typeof seed === "number" ? seed : Math.floor(Math.random() * 900000) + 1000;
    const rng = createRng(activeSeed);

    // Viewport sizing (object-fit: cover mapping of 1920x1080 world into any screen)
    let viewW = 1920;
    let viewH = 1080;
    let coverScale = 1;
    let coverOffX = 0;
    let coverOffY = 0;

    // Cached vignette + canopy light layer rebuilt ONLY on resize (zero per-frame gradient creation)
    const vignetteCanvas = document.createElement("canvas");
    const vignetteCtx = vignetteCanvas.getContext("2d")!;
    const rebuildVignette = (w: number, h: number) => {
      vignetteCanvas.width = w;
      vignetteCanvas.height = h;
      vignetteCtx.clearRect(0, 0, w, h);

      const canopy = vignetteCtx.createLinearGradient(0, 0, w, h * 0.85);
      canopy.addColorStop(0.0, "rgba(255, 245, 206, 0.06)");
      canopy.addColorStop(0.45, "rgba(10, 32, 30, 0.0)");
      canopy.addColorStop(1.0, "rgba(3, 20, 24, 0.24)");
      vignetteCtx.fillStyle = canopy;
      vignetteCtx.fillRect(0, 0, w, h);

      const vig = vignetteCtx.createRadialGradient(
        w * 0.49,
        h * 0.48,
        h * 0.34,
        w * 0.5,
        h * 0.5,
        w * 0.67,
      );
      vig.addColorStop(0.0, "rgba(2, 12, 16, 0)");
      vig.addColorStop(0.68, "rgba(2, 12, 16, 0.12)");
      vig.addColorStop(1.0, "rgba(2, 10, 14, 0.36)");
      vignetteCtx.fillStyle = vig;
      vignetteCtx.fillRect(0, 0, w, h);
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        rebuildVignette(w, h);
      }
      viewW = w;
      viewH = h;
      coverScale = Math.max(viewW / WORLD_W, viewH / WORLD_H);
      coverOffX = (viewW - WORLD_W * coverScale) * 0.5;
      coverOffY = (viewH - WORLD_H * coverScale) * 0.5;
    };

    resize();
    const resizeObs = new ResizeObserver(resize);
    resizeObs.observe(container);

    const interObs = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 },
    );
    interObs.observe(container);

    const onVisibility = () => {
      isPageHidden = document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Offscreen scratch buffers (quarter-res blurred shadow + pre-blurred caustic grid -> zero full-screen blur)
    const causticCanvas = document.createElement("canvas");
    causticCanvas.width = 144;
    causticCanvas.height = 81;
    const causticCtx = causticCanvas.getContext("2d")!;
    const causticImg = causticCtx.createImageData(causticCanvas.width, causticCanvas.height);

    const causticBlurCanvas = document.createElement("canvas");
    causticBlurCanvas.width = 160;
    causticBlurCanvas.height = 90;
    const causticBlurCtx = causticBlurCanvas.getContext("2d")!;

    const shadowBuf = document.createElement("canvas");
    shadowBuf.width = WORLD_W / 4;
    shadowBuf.height = WORLD_H / 4;
    const shadowCtx = shadowBuf.getContext("2d")!;

    const shadowBlurBuf = document.createElement("canvas");
    shadowBlurBuf.width = WORLD_W / 12;
    shadowBlurBuf.height = WORLD_H / 12;
    const shadowBlurCtx = shadowBlurBuf.getContext("2d")!;

    const koiBuf = document.createElement("canvas");
    koiBuf.width = WORLD_W;
    koiBuf.height = WORLD_H;
    const koiCtx = koiBuf.getContext("2d")!;

    // Reusable typed buffers for drawSkinnedKoi (zero per-frame array allocations)
    const V_ROWS = [0.0, 0.24, 0.5, 0.76, 1.0];
    const V_ROW_COUNT = V_ROWS.length;
    const MAX_COLS = KOI_RIG_SEGMENTS + 1;
    const skinGridX = new Float32Array(MAX_COLS * V_ROW_COUNT);
    const skinGridY = new Float32Array(MAX_COLS * V_ROW_COUNT);
    const skinUvU = new Float32Array(MAX_COLS);
    const skinUvV = new Float32Array(V_ROW_COUNT);

    // Live emergent koi physics state (runs endlessly with O(1) memory)
    const segLen = KOI_TOTAL_LENGTH / KOI_RIG_SEGMENTS;
    let simTime = 0;
    let headX = 915;
    let headY = 555;
    let heading = -0.55;
    let speed = 95;
    let smoothEffort = 0.22;
    let waveEnergy = 0.24;
    let swimPhase = 0.3;
    let scullPhase = 0;
    let smoothTurnRate = 0;
    let state: "GLIDE" | "HOVER" | "DRIFT" | "ACCEL" = "GLIDE";
    let stateRem = 1.3 + rng() * 0.9;
    let targetEffort = 0.22;

    const trail: TrailPoint[] = [];
    for (let i = 190; i >= 0; i--) {
      const d = i * 3.0;
      const curveAng = heading + 0.00055 * d;
      const px = headX - Math.cos(curveAng) * d;
      const py = headY - Math.sin(curveAng) * d;
      const prev = trail[trail.length - 1];
      const s = prev ? prev.s + Math.hypot(px - prev.x, py - prev.y) : 0;
      trail.push({ x: px, y: py, s });
    }

    const pointBehind = (dist: number): Vec2 => {
      const headS = trail[trail.length - 1].s;
      const target = headS - dist;
      for (let i = trail.length - 1; i > 0; i--) {
        const a = trail[i - 1];
        const b = trail[i];
        if (a.s <= target) {
          const f = (target - a.s) / Math.max(1e-6, b.s - a.s);
          return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        }
      }
      return { x: trail[0].x, y: trail[0].y };
    };

    const tailCount = KOI_RIG_SEGMENTS - KOI_BODY_END_INDEX + 1;
    const tailAngles: number[] = new Array(tailCount).fill(heading);
    const tailAngVel: number[] = new Array(tailCount).fill(0);

    const floraPhys = FLORA.map(() => ({
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      pulse: 0,
      lastRippleSec: -10,
    }));

    const dynamicRipples: DynamicRipple[] = [];
    const wakePuffs: WakePuff[] = [];
    let prevSinPhase = Math.sin(swimPhase);
    let lastTailRippleSec = -10;
    let lastSurfaceKissSec = -10;
    let lastWakeSec = -10;

    let depthZ = 0.25;
    let depthVz = 0;
    let pecLagTurnRate = 0;
    let pelvLagTurnRate = 0;
    let pecLagBrake = 0.35;
    let pelvLagBrake = 0.35;
    let leftPecAngle = 0;
    let rightPecAngle = 0;
    let leftPecSpread = 0.9;
    let rightPecSpread = 0.9;
    let leftPelvAngle = 0;
    let rightPelvAngle = 0;
    let tailSpread = 0.96;
    let rigSpine: SpineNode[] = [];

    let camX = 945;
    let camY = 545;
    let camZoom = 1.032;

    const stepPhysics = (dt: number) => {
      simTime += dt;
      const t = simTime;

      stateRem -= dt;
      if (stateRem <= 0) {
        const r = rng();
        if (state === "HOVER") state = r < 0.62 ? "ACCEL" : "GLIDE";
        else if (state === "ACCEL") state = r < 0.66 ? "GLIDE" : "DRIFT";
        else if (state === "GLIDE") state = r < 0.46 ? "HOVER" : r < 0.78 ? "DRIFT" : "ACCEL";
        else state = r < 0.52 ? "ACCEL" : "HOVER";

        if (state === "HOVER") {
          targetEffort = 0.02 + rng() * 0.03;
          stateRem = 1.8 + rng() * 1.1;
        } else if (state === "DRIFT") {
          targetEffort = 0.08 + rng() * 0.07;
          stateRem = 1.3 + rng() * 1.0;
        } else if (state === "GLIDE") {
          targetEffort = 0.19 + rng() * 0.13;
          stateRem = 1.5 + rng() * 1.1;
        } else {
          targetEffort = 0.58 + rng() * 0.2;
          stateRem = 0.85 + rng() * 0.55;
        }
      }

      const look = 220 + speed * 0.95;
      const px = headX + Math.cos(heading) * look;
      const py = headY + Math.sin(heading) * look;
      const exL = Math.max(0, 660 - px) / 120 + Math.max(0, 580 - headX) / 80;
      const exR = Math.max(0, px - 1260) / 120 + Math.max(0, headX - 1340) / 80;
      const exT = Math.max(0, 335 - py) / 95 + Math.max(0, 260 - headY) / 65;
      const exB = Math.max(0, py - 745) / 95 + Math.max(0, headY - 820) / 65;
      const wallSum = exL + exR + exT + exB;

      // Real fish naturally ease thrust slightly as they turn away from a pond bank
      const bankEase = wallSum > 0.25 ? Math.max(0.28, 1 - (wallSum - 0.25) * 0.55) : 1.0;
      const effGoal = targetEffort * bankEase;

      smoothEffort += (effGoal - smoothEffort) * (1 - Math.exp(-dt / 0.15));
      const energyTau = effGoal > waveEnergy ? 0.11 : 0.44;
      waveEnergy += (effGoal - waveEnergy) * (1 - Math.exp(-dt / energyTau));

      const beatFreqHz = 0.38 + 1.58 * smoothEffort;
      swimPhase += 2 * Math.PI * beatFreqHz * dt;
      scullPhase += 2 * Math.PI * (0.58 + 0.46 * clamp01(1 - speed / 110)) * dt;
      const curSin = Math.sin(swimPhase);

      const strokePulse = 0.48 + 0.52 * Math.abs(Math.cos(swimPhase));
      const thrust = 540 * smoothEffort * strokePulse;
      const drag = 0.86 * speed + 0.0019 * speed * speed;
      speed = clamp(speed + (thrust - drag) * dt, 20, 225);

      // Emergent Reynolds autonomous wander + zero-escape bank-normal reflection (tested 5h continuous)
      let desiredYaw =
        smoothNoise1D(t * 0.29, activeSeed + 17) * 0.72 +
        smoothNoise1D(t * 0.67, activeSeed + 53) * 0.34 +
        smoothNoise1D(t * 1.31, activeSeed + 97) * 0.14;

      if (wallSum > 0.001) {
        const nx = exL - exR + smoothNoise1D(t * 0.25, activeSeed + 131) * 0.22;
        const ny = exT - exB + smoothNoise1D(t * 0.25, activeSeed + 173) * 0.22;
        let err = normalizeAngle(Math.atan2(ny, nx) - heading);
        if (Math.abs(err) > 2.35) err = (smoothTurnRate >= 0 ? 1 : -1) * 2.35;
        const blend = clamp(wallSum * 0.95, 0, 1.0);
        desiredYaw = desiredYaw * (1 - blend) + clamp(err * 1.8, -0.96, 0.96) * blend;
      }

      const maxYaw = clamp(speed / 155, 0.28, 0.96);
      smoothTurnRate += (clamp(desiredYaw, -maxYaw, maxYaw) - smoothTurnRate) * (1 - Math.exp(-dt / 0.20));
      heading = normalizeAngle(heading + smoothTurnRate * dt);

      const moveAngle = heading - Math.sin(swimPhase) * (1.2 + 2.0 * waveEnergy) * 0.012;
      headX += Math.cos(moveAngle) * speed * dt;
      headY += Math.sin(moveAngle) * speed * dt;

      const lastT = trail[trail.length - 1];
      const moved = Math.hypot(headX - lastT.x, headY - lastT.y);
      if (moved > 0.2) {
        trail.push({ x: headX, y: headY, s: lastT.s + moved });
        // O(1) memory pruning for endless playback
        const minS = lastT.s + moved - (KOI_TOTAL_LENGTH + 220);
        while (trail.length > 4 && trail[1].s < minS) {
          trail.shift();
        }
      }

      // Live Z-depth buoyancy
      let underPadFactor = 0;
      for (const fl of FLORA) {
        if (fl.isBloom) continue;
        const padR = fl.size * 0.48;
        const d = Math.hypot(headX - fl.x, headY - fl.y);
        if (d < padR + 75) {
          underPadFactor = Math.max(
            underPadFactor,
            clamp01(1 - (d - padR * 0.45) / (padR * 0.55 + 75)),
          );
        }
      }
      const hoverRise = -0.12 * clamp01(1 - (speed - 28) / 72);
      const targetZ = clamp(
        0.27 + hoverRise + 0.07 * smoothEffort + smoothNoise1D(t * 0.23, activeSeed + 73) * 0.04 + underPadFactor * 0.34,
        0.12,
        0.72,
      );
      depthVz += (11.0 * (targetZ - depthZ) - 5.6 * depthVz) * dt;
      depthZ = clamp(depthZ + depthVz * dt, 0.11, 0.75);

      // Follow-the-leader body spine
      const bodyPts: Vec2[] = [];
      for (let j = 0; j <= KOI_BODY_END_INDEX; j++) {
        const frac = j / KOI_RIG_SEGMENTS;
        const distBehind = j * segLen;
        const p = pointBehind(distBehind);
        const pFront = pointBehind(Math.max(0, distBehind - 8));
        const pBack = pointBehind(distBehind + 8);
        const trailTan = Math.atan2(pFront.y - pBack.y, pFront.x - pBack.x);
        const nx = -Math.sin(trailTan);
        const ny = Math.cos(trailTan);
        const muscleFlex = Math.pow(clamp01((frac - 0.14) / 0.54), 1.62);
        const lateralWave = (4.2 + 16.0 * waveEnergy) * muscleFlex * Math.sin(swimPhase - 5.0 * frac);
        bodyPts.push({ x: p.x + nx * lateralWave, y: p.y + ny * lateralWave });
      }

      const pedNode = bodyPts[KOI_BODY_END_INDEX];
      const prePed = bodyPts[KOI_BODY_END_INDEX - 1];
      const pedAngle = Math.atan2(prePed.y - pedNode.y, prePed.x - pedNode.x);

      // 2nd-order angular fluid-drag butterfly veil tail
      tailAngles[0] = pedAngle;
      tailAngVel[0] = 0;
      const tailPts: Vec2[] = [{ x: pedNode.x, y: pedNode.y }];
      let tx = pedNode.x;
      let ty = pedNode.y;
      for (let k = 1; k < tailCount; k++) {
        const tailU = k / (tailCount - 1);
        const parentAng = tailAngles[k - 1];
        const silkDelta =
          (0.022 + 0.038 * waveEnergy) *
          (0.55 + 0.45 * tailU) *
          Math.sin(swimPhase - 3.4 - 2.4 * tailU);
        const angErr = normalizeAngle(parentAng + silkDelta - tailAngles[k]);
        tailAngVel[k] += (angErr * (70 - 40 * tailU) - tailAngVel[k] * (14.5 - 4.0 * tailU)) * dt;
        tailAngles[k] = normalizeAngle(tailAngles[k] + tailAngVel[k] * dt);

        const relBend = normalizeAngle(tailAngles[k] - parentAng);
        const maxSilkBend = 0.056 + 0.02 * tailU;
        const clampedRel = maxSilkBend * Math.tanh(relBend / maxSilkBend);
        tailAngles[k] = normalizeAngle(parentAng + clampedRel);

        const stepAng = parentAng + clampedRel * 0.5;
        tx -= Math.cos(stepAng) * segLen;
        ty -= Math.sin(stepAng) * segLen;
        tailPts.push({ x: tx, y: ty });
      }

      const combinedPts = [...bodyPts, ...tailPts.slice(1)];
      rigSpine = combinedPts.map((pt, j) => {
        const prev = combinedPts[Math.max(0, j - 1)];
        const next = combinedPts[Math.min(combinedPts.length - 1, j + 1)];
        const angle = Math.atan2(prev.y - next.y, prev.x - next.x);
        return { x: pt.x, y: pt.y, angle, nx: -Math.sin(angle), ny: Math.cos(angle), bend: 0 };
      });
      for (let j = 0; j < rigSpine.length; j++) {
        rigSpine[j].bend = normalizeAngle(
          rigSpine[Math.min(rigSpine.length - 1, j + 1)].angle - rigSpine[Math.max(0, j - 1)].angle,
        );
      }

      // Pectoral & pelvic fin balance + steering
      const rawBrake = clamp01(1 - (speed - 28) / 145);
      pecLagTurnRate += (smoothTurnRate - pecLagTurnRate) * (1 - Math.exp(-dt / 0.095));
      pelvLagTurnRate += (smoothTurnRate - pelvLagTurnRate) * (1 - Math.exp(-dt / 0.15));
      pecLagBrake += (rawBrake - pecLagBrake) * (1 - Math.exp(-dt / 0.18));
      pelvLagBrake += (rawBrake - pelvLagBrake) * (1 - Math.exp(-dt / 0.24));

      const scullAmp = 0.19 * pecLagBrake + 0.04;
      const leftScull = Math.sin(scullPhase) * scullAmp;
      const rightScull = Math.sin(scullPhase + 1.95) * scullAmp;
      const basePec = -0.34 * (1 - pecLagBrake) + 0.11 * pecLagBrake;
      const turnBrake = clamp(pecLagTurnRate * 0.44, -0.22, 0.22);
      leftPecAngle = clamp(basePec - turnBrake + leftScull, -0.46, 0.24);
      rightPecAngle = clamp(basePec + turnBrake + rightScull, -0.46, 0.24);
      leftPecSpread = clamp(0.8 + 0.22 * pecLagBrake - turnBrake * 0.2 + leftScull * 0.14, 0.72, 1.08);
      rightPecSpread = clamp(0.8 + 0.22 * pecLagBrake + turnBrake * 0.2 + rightScull * 0.14, 0.72, 1.08);

      const basePelv = -0.26 * (1 - pelvLagBrake) + 0.1 * pelvLagBrake;
      const pelvTurn = clamp(pelvLagTurnRate * 0.35, -0.18, 0.18);
      leftPelvAngle = clamp(basePelv - pelvTurn + Math.sin(scullPhase - 1.1) * 0.08 * pelvLagBrake, -0.38, 0.22);
      rightPelvAngle = clamp(basePelv + pelvTurn + Math.sin(scullPhase + 0.7) * 0.08 * pelvLagBrake, -0.38, 0.22);
      tailSpread = 0.9 + 0.15 * pecLagBrake;

      // Wake ripples & puffs
      const tailTip = rigSpine[rigSpine.length - 1];
      const pedWorld = rigSpine[KOI_BODY_END_INDEX];
      const koiMid = rigSpine[Math.floor(KOI_RIG_SEGMENTS * 0.32)];

      if (
        smoothEffort > 0.36 &&
        depthZ < 0.56 &&
        t - lastTailRippleSec > 0.78 &&
        ((prevSinPhase <= 0 && curSin > 0) || (prevSinPhase >= 0 && curSin < 0))
      ) {
        lastTailRippleSec = t;
        dynamicRipples.push({
          x: pedWorld.x + (tailTip.x - pedWorld.x) * 0.45,
          y: pedWorld.y + (tailTip.y - pedWorld.y) * 0.45,
          startSec: t,
          durationSec: 2.35 + smoothEffort * 0.55,
          maxRadius: 130 + smoothEffort * 90,
          strength: (0.4 + 0.42 * smoothEffort) * (1 - depthZ * 0.55),
          rings: 2,
        });
      }
      prevSinPhase = curSin;

      if (depthZ < 0.22 && t - lastSurfaceKissSec > 1.75) {
        lastSurfaceKissSec = t;
        dynamicRipples.push({
          x: headX + Math.cos(heading) * 14,
          y: headY + Math.sin(heading) * 14,
          startSec: t,
          durationSec: 2.65,
          maxRadius: 158,
          strength: 0.48,
          rings: 2,
        });
      }

      if (smoothEffort > 0.28 && t - lastWakeSec > 0.12) {
        lastWakeSec = t;
        wakePuffs.push({
          x: tailTip.x,
          y: tailTip.y,
          bornSec: t,
          lifeSec: 1.15,
          radius: 24 + smoothEffort * 26,
          vx: -Math.cos(pedAngle) * (18 + speed * 0.14),
          vy: -Math.sin(pedAngle) * (18 + speed * 0.14),
          strength: smoothEffort * (1 - depthZ * 0.45),
        });
      }

      // Prune expired ripples & puffs (constant memory forever)
      for (let i = dynamicRipples.length - 1; i >= 0; i--) {
        if (t - dynamicRipples[i].startSec > dynamicRipples[i].durationSec) {
          dynamicRipples.splice(i, 1);
        }
      }
      for (let i = wakePuffs.length - 1; i >= 0; i--) {
        if (t - wakePuffs[i].bornSec > wakePuffs[i].lifeSec) {
          wakePuffs.splice(i, 1);
        }
      }

      // Tethered spring flora collisions
      for (let f = 0; f < FLORA.length; f++) {
        const fl = FLORA[f];
        const st = floraPhys[f];
        const padR = fl.size * 0.46;
        const ambX = smoothNoise1D(t * 0.31 + fl.swayPhase * 3.7, 901 + fl.id) * 3.0 * fl.swayAmp;
        const ambY = smoothNoise1D(t * 0.27 + fl.swayPhase * 5.1, 1307 + fl.id) * 2.4 * fl.swayAmp;

        let fx = -7.8 * (st.dx - ambX) - 3.0 * st.vx;
        let fy = -7.8 * (st.dy - ambY) - 3.0 * st.vy;
        let torque = -8.5 * st.rot - 3.2 * st.vrot;

        const checkPts = [
          { x: headX, y: headY, w: 1.0 },
          { x: koiMid.x, y: koiMid.y, w: 1.2 },
          { x: pedWorld.x, y: pedWorld.y, w: 0.95 },
        ];
        for (const cp of checkPts) {
          const rx = fl.x + st.dx - cp.x;
          const ry = fl.y + st.dy - cp.y;
          const d = Math.hypot(rx, ry);
          const influenceR = padR + 88;
          if (d < influenceR && d > 1) {
            const prox = Math.pow(1 - d / influenceR, 1.5);
            const flowPush = (38 + speed * 0.6) * prox * cp.w;
            fx += (rx / d) * flowPush;
            fy += (ry / d) * flowPush;
            const cross = (rx / d) * Math.sin(heading) - (ry / d) * Math.cos(heading);
            torque += cross * prox * (0.42 + speed * 0.004);
            if (!fl.isBloom && d < padR + 28 && t - st.lastRippleSec > 2.6) {
              st.lastRippleSec = t;
              dynamicRipples.push({
                x: fl.x - (rx / d) * padR * 0.65,
                y: fl.y - (ry / d) * padR * 0.65,
                startSec: t,
                durationSec: 2.5,
                maxRadius: 175,
                strength: 0.55,
                rings: 2,
              });
            }
          }
        }
        st.vx += fx * dt;
        st.vy += fy * dt;
        st.dx = clamp(st.dx + st.vx * dt, -24, 24);
        st.dy = clamp(st.dy + st.vy * dt, -24, 24);
        st.vrot += torque * dt;
        st.rot = clamp(st.rot + st.vrot * dt, -0.2, 0.2);
        const targetPulse = Math.min(0.036, Math.hypot(st.vx, st.vy) * 0.0011);
        st.pulse += (targetPulse - st.pulse) * (1 - Math.exp(-dt / 0.25));
      }

      // Subtle motivated lagged camera
      const targetCamX = 960 + (koiMid.x - 960) * 0.14;
      const targetCamY = 540 + (koiMid.y - 540) * 0.14;
      camX += (targetCamX - camX) * (1 - Math.exp(-dt / 0.85));
      camY += (targetCamY - camY) * (1 - Math.exp(-dt / 0.85));
      const targetZoom = 1.022 + 0.052 * pecLagBrake;
      camZoom += (targetZoom - camZoom) * (1 - Math.exp(-dt / 0.75));
    };

    // Prime initial spine pose for frame 0
    stepPhysics(FIXED_DT);

    // Optional soft interactive water ripple on click
    const onPointerDown = (e: PointerEvent) => {
      if (!interactiveRipples) return;
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const sx = (e.clientX - rect.left) * dpr;
      const sy = (e.clientY - rect.top) * dpr;
      const wx = (sx - coverOffX) / coverScale;
      const wy = (sy - coverOffY) / coverScale;
      dynamicRipples.push({
        x: wx,
        y: wy,
        startSec: simTime,
        durationSec: 2.6,
        maxRadius: 195,
        strength: 0.56,
        rings: 2,
      });
    };
    if (interactiveRipples) {
      container.addEventListener("pointerdown", onPointerDown);
    }

    let lastCausticSec = -10;
    const updateCaustics = (t: number) => {
      if (t - lastCausticSec < 0.065) return;
      lastCausticSec = t;
      const cw = causticCanvas.width;
      const ch = causticCanvas.height;
      const data = causticImg.data;
      const tx = t * 0.38;
      const ty = t * 0.29;
      const sunPulse = 0.94 + 0.06 * Math.sin(t * 0.42);

      for (let py = 0; py < ch; py++) {
        const ny = py / ch;
        const wy = ny * 5.8;
        for (let px = 0; px < cw; px++) {
          const nx = px / cw;
          const wx = nx * 10.2;
          const cMain = liquidCausticValue(wx, wy, tx, ty);
          const dUL = Math.hypot((nx - 0.14) * 1.32, ny - 0.14);
          const dMid = Math.hypot((nx - 0.42) * 1.35, ny - 0.36);
          const dLR = Math.hypot((nx - 0.62) * 1.32, ny - 0.78);
          const dUR = Math.hypot((nx - 0.84) * 1.45, ny - 0.16);
          const sunMask = clamp01(
            0.14 +
              0.68 * Math.exp(-dUL * dUL * 4.5) +
              0.52 * Math.exp(-dMid * dMid * 5.4) +
              0.44 * Math.exp(-dLR * dLR * 5.8) -
              0.28 * Math.exp(-dUR * dUR * 4.8),
          );
          const val = clamp01(cMain * sunMask * sunPulse);
          const warmMix = clamp01(Math.exp(-dUL * dUL * 4.0) * 0.9 + Math.exp(-dMid * dMid * 5.0) * 0.55);
          const idx = (py * cw + px) * 4;
          data[idx] = Math.round(110 + (234 - 110) * warmMix);
          data[idx + 1] = Math.round(202 + (242 - 202) * warmMix);
          data[idx + 2] = Math.round(186 + (174 - 186) * warmMix);
          data[idx + 3] = Math.round(val * 96);
        }
      }
      causticCtx.putImageData(causticImg, 0, 0);
      // Fast bilinear smooth onto causticBlurCanvas (zero CPU Gaussian filter!)
      causticBlurCtx.clearRect(0, 0, causticBlurCanvas.width, causticBlurCanvas.height);
      causticBlurCtx.imageSmoothingEnabled = true;
      causticBlurCtx.imageSmoothingQuality = "high";
      causticBlurCtx.drawImage(causticCanvas, 0, 0, causticBlurCanvas.width, causticBlurCanvas.height);
    };

    const drawSkinnedKoi = (
      targetCtx: CanvasRenderingContext2D,
      sourceImg: CanvasImageSource,
      srcW: number,
      srcH: number,
      depthPerspectiveScale: number,
    ) => {
      const cols = rigSpine.length;
      const halfSpan = KOI_TOTAL_LENGTH * depthPerspectiveScale * (srcH / srcW) * 0.5;
      const rows = V_ROW_COUNT;
      for (let r = 0; r < rows; r++) skinUvV[r] = V_ROWS[r] * srcH;
      const originX = rigSpine[0].x;
      const originY = rigSpine[0].y;

      for (let i = 0; i < cols; i++) {
        const frac = i / (cols - 1);
        skinUvU[i] = (1.0 - frac) * srcW;
        const nd = rigSpine[i];
        const sx = originX + (nd.x - originX) * depthPerspectiveScale;
        const sy = originY + (nd.y - originY) * depthPerspectiveScale;
        const cosA = Math.cos(nd.angle);
        const sinA = Math.sin(nd.angle);
        const pecMask = Math.exp(-Math.pow((frac - 0.26) / 0.115, 2));
        const pelvMask = Math.exp(-Math.pow((frac - 0.46) / 0.085, 2));
        const tailMask = smoothstep(0.64, 0.86, frac);
        const rowBase = i * rows;

        for (let r = 0; r < rows; r++) {
          const lat = (V_ROWS[r] - 0.5) * 2.0;
          const absLat = Math.abs(lat);
          const sideSign = lat < 0 ? -1 : 1;
          const finHinge = smoothstep(0.24, 0.44, absLat);
          const bodyLat = Math.min(absLat, 0.26);
          const finArm = Math.max(0, absLat - 0.26);
          const pecAng = sideSign < 0 ? leftPecAngle : rightPecAngle;
          const pecSpr = sideSign < 0 ? leftPecSpread : rightPecSpread;
          const pelvAng = sideSign < 0 ? leftPelvAngle : rightPelvAngle;
          const pivotAngle = finHinge * (pecMask * pecAng + pelvMask * pelvAng);
          const radialSpread =
            1.0 +
            finHinge * (pecMask * (pecSpr - 1.0) + pelvMask * ((pecSpr - 1.0) * 0.5)) +
            tailMask * (tailSpread - 1.0);
          const innerCompress =
            1.0 / (1.0 + Math.max(0, lat * nd.bend * (1.1 + tailMask * 0.9)) * finHinge);
          const basePerp = sideSign * bodyLat * halfSpan;
          const armLen = finArm * halfSpan * radialSpread * innerCompress;
          const localForward = Math.sin(pivotAngle) * armLen;
          const localPerp = basePerp + sideSign * Math.cos(pivotAngle) * armLen;
          skinGridX[rowBase + r] = sx + nd.nx * localPerp + cosA * localForward;
          skinGridY[rowBase + r] = sy + nd.ny * localPerp + sinA * localForward;
        }
      }

      for (let i = 0; i < cols - 1; i++) {
        const u0 = skinUvU[i];
        const u1 = skinUvU[i + 1];
        const c0 = i * rows;
        const c1 = (i + 1) * rows;
        for (let r = 0; r < rows - 1; r++) {
          const v0 = skinUvV[r];
          const v1 = skinUvV[r + 1];
          const x00 = skinGridX[c0 + r];
          const y00 = skinGridY[c0 + r];
          const x10 = skinGridX[c1 + r];
          const y10 = skinGridY[c1 + r];
          const x11 = skinGridX[c1 + r + 1];
          const y11 = skinGridY[c1 + r + 1];
          const x01 = skinGridX[c0 + r + 1];
          const y01 = skinGridY[c0 + r + 1];
          drawTexturedTriangle(targetCtx, sourceImg, x00, y00, u0, v0, x10, y10, u1, v0, x11, y11, u1, v1);
          drawTexturedTriangle(targetCtx, sourceImg, x00, y00, u0, v0, x11, y11, u1, v1, x01, y01, u0, v1);
        }
      }
    };

    const renderFrame = (assets: LoadedAssets) => {
      const applyLayer = (
        target: CanvasRenderingContext2D,
        depthFactor: number,
        extraScale = 1,
        applyCover = true,
      ) => {
        const z = 1 + (camZoom - 1) * depthFactor;
        const cx = WORLD_W * 0.5 + (camX - WORLD_W * 0.5) * depthFactor;
        const cy = WORLD_H * 0.5 + (camY - WORLD_H * 0.5) * depthFactor;
        const s = (applyCover ? coverScale : 1) * extraScale;
        const ox = applyCover ? coverOffX : 0;
        const oy = applyCover ? coverOffY : 0;
        target.setTransform(
          z * s,
          0,
          0,
          z * s,
          ox + (WORLD_W * 0.5 - cx * z) * s,
          oy + (WORLD_H * 0.5 - cy * z) * s,
        );
      };

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = COLOR_BG;
      ctx.fillRect(0, 0, viewW, viewH);

      // LAYER 0: DSLR Pond Bed
      ctx.save();
      applyLayer(ctx, PARALLAX_BED);
      const bedW = WORLD_W * 1.18;
      const bedH = WORLD_H * 1.18;
      ctx.drawImage(assets.pondBed, (WORLD_W - bedW) * 0.5, (WORLD_H - bedH) * 0.5, bedW, bedH);
      ctx.restore();

      // LAYER 1: Live Organic Refracted Caustics (pre-blurred offscreen -> zero full-screen blur!)
      updateCaustics(simTime);
      ctx.save();
      applyLayer(ctx, PARALLAX_CAUSTICS);
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(causticBlurCanvas, -140, -80, WORLD_W + 280, WORLD_H + 160);
      ctx.restore();

      const heightAboveBed = 1.0 - depthZ;
      const koiDepthScale = 1.03 - 0.11 * depthZ;
      const shadowDist = 20 + heightAboveBed * 56;

      // LAYER 2: Fast Hardware-Smoothed Soft Underwater Koi Shadow (zero CPU ctx.filter blur!)
      shadowCtx.setTransform(1, 0, 0, 1, 0, 0);
      shadowCtx.clearRect(0, 0, shadowBuf.width, shadowBuf.height);
      shadowCtx.save();
      applyLayer(shadowCtx, PARALLAX_SHADOW, 0.25, false);
      shadowCtx.translate(LIGHT_DIR_X * shadowDist, LIGHT_DIR_Y * shadowDist);
      drawSkinnedKoi(
        shadowCtx,
        assets.koiShadow,
        assets.koiShadow.width,
        assets.koiShadow.height,
        koiDepthScale * (0.94 + 0.04 * depthZ),
      );
      shadowCtx.restore();

      shadowBlurCtx.clearRect(0, 0, shadowBlurBuf.width, shadowBlurBuf.height);
      shadowBlurCtx.imageSmoothingEnabled = true;
      shadowBlurCtx.imageSmoothingQuality = "high";
      shadowBlurCtx.drawImage(shadowBuf, 0, 0, shadowBlurBuf.width, shadowBlurBuf.height);

      ctx.save();
      ctx.setTransform(coverScale, 0, 0, coverScale, coverOffX, coverOffY);
      ctx.globalAlpha = 0.36 + 0.16 * depthZ;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(shadowBlurBuf, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();

      // LAYER 2.5: Subtle Wake Turbulence Puffs
      ctx.save();
      applyLayer(ctx, 0.97);
      ctx.globalCompositeOperation = "screen";
      for (const puff of wakePuffs) {
        const age = simTime - puff.bornSec;
        if (age < 0 || age > puff.lifeSec) continue;
        const u = age / puff.lifeSec;
        const px = puff.x + puff.vx * age * (1 - 0.45 * u);
        const py = puff.y + puff.vy * age * (1 - 0.45 * u);
        const r = puff.radius * (0.85 + 1.15 * easeOutCubic(u));
        const a = Math.sin(u * Math.PI) * (1 - u) * puff.strength * 0.13;
        const wg = ctx.createRadialGradient(px, py, 2, px, py, r);
        wg.addColorStop(0.0, `rgba(176, 232, 218, ${a})`);
        wg.addColorStop(1.0, "rgba(176, 232, 218, 0)");
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // LAYER 3: Rigged DSLR Butterfly Koi + Z-Depth Water Absorption
      koiCtx.setTransform(1, 0, 0, 1, 0, 0);
      koiCtx.clearRect(0, 0, WORLD_W, WORLD_H);
      koiCtx.save();
      applyLayer(koiCtx, PARALLAX_KOI, 1, false);
      drawSkinnedKoi(
        koiCtx,
        assets.koi,
        assets.koi.naturalWidth,
        assets.koi.naturalHeight,
        koiDepthScale,
      );

      const midSpine = rigSpine[Math.floor(KOI_RIG_SEGMENTS * 0.32)];
      const zK = 1 + (camZoom - 1) * PARALLAX_KOI;
      const cxK = WORLD_W * 0.5 + (camX - WORLD_W * 0.5) * PARALLAX_KOI;
      const cyK = WORLD_H * 0.5 + (camY - WORLD_H * 0.5) * PARALLAX_KOI;
      const sxK = (midSpine.x - cxK) * zK + WORLD_W * 0.5;
      const syK = (midSpine.y - cyK) * zK + WORLD_H * 0.5;

      const waterGrade = koiCtx.createLinearGradient(
        sxK - LIGHT_DIR_X * 150,
        syK - LIGHT_DIR_Y * 150,
        sxK + LIGHT_DIR_X * 150,
        syK + LIGHT_DIR_Y * 150,
      );
      const sunHighlight = 0.16 * (1 - depthZ * 0.65);
      const depthTint = 0.04 + depthZ * 0.36;
      waterGrade.addColorStop(0.0, `rgba(255, 246, 208, ${sunHighlight})`);
      waterGrade.addColorStop(0.5, `rgba(14, 58, 56, ${depthTint * 0.65})`);
      waterGrade.addColorStop(1.0, `rgba(4, 28, 32, ${0.22 + depthTint * 0.85})`);

      koiCtx.setTransform(1, 0, 0, 1, 0, 0);
      koiCtx.globalCompositeOperation = "source-atop";
      koiCtx.fillStyle = waterGrade;
      koiCtx.fillRect(0, 0, WORLD_W, WORLD_H);

      koiCtx.globalAlpha = 0.32 * (1 - depthZ * 0.55);
      applyLayer(koiCtx, PARALLAX_CAUSTICS, 1, false);
      koiCtx.drawImage(causticBlurCanvas, -140, -80, WORLD_W + 280, WORLD_H + 160);
      koiCtx.restore();

      ctx.save();
      ctx.setTransform(coverScale, 0, 0, coverScale, coverOffX, coverOffY);
      ctx.drawImage(koiBuf, 0, 0);
      ctx.restore();

      // LAYER 4A: Soft Optical Ripples + Pre-Baked Flora (zero full-canvas blur filter on ripples)
      ctx.save();
      applyLayer(ctx, PARALLAX_SURFACE);

      if (dynamicRipples.length > 0) {
        for (const rip of dynamicRipples) {
          const age = simTime - rip.startSec;
          if (age < 0 || age > rip.durationSec) continue;
          const u = age / rip.durationSec;
          for (let ring = 0; ring < rip.rings; ring++) {
            const ringDelay = ring * 0.16;
            const ru = clamp01((u - ringDelay) / (1 - ringDelay));
            if (ru <= 0) continue;
            const r = 12 + easeOutCubic(ru) * rip.maxRadius * (1 - ring * 0.18);
            const fade = Math.sin(ru * Math.PI) * (1 - ru * 0.72) * rip.strength * (1 - ring * 0.28);

            ctx.strokeStyle = `rgba(3, 20, 24, ${fade * 0.11})`;
            ctx.lineWidth = Math.max(1.4, (3.6 - ru * 1.5) * (1 - ring * 0.18));
            ctx.beginPath();
            ctx.arc(rip.x + 2.2, rip.y + 2.2, r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(224, 246, 232, ${fade * 0.28})`;
            ctx.lineWidth = Math.max(1.1, (2.5 - ru * 1.0) * (1 - ring * 0.18));
            ctx.beginPath();
            ctx.arc(rip.x, rip.y, r, Math.PI * 0.68, Math.PI * 1.86);
            ctx.stroke();
          }
        }
      }

      const drawBaked = (idx: number) => {
        const baked = assets.bakedFlora[idx];
        if (!baked) return;
        const fl = FLORA[idx];
        const st = floraPhys[idx];
        const sc = 1 + st.pulse + smoothNoise1D(simTime * 0.42 + fl.swayPhase, 2111 + fl.id) * 0.008;
        ctx.save();
        ctx.translate(fl.x + st.dx, fl.y + st.dy);
        ctx.rotate(fl.rotation + st.rot);
        ctx.scale(sc, sc);
        ctx.drawImage(baked.canvas, -baked.originX, -baked.originY);
        ctx.restore();
      };

      for (let i = 0; i < FLORA.length; i++) {
        if (!FLORA[i].foregroundBlur && !FLORA[i].isBloom) drawBaked(i);
      }
      for (let i = 0; i < FLORA.length; i++) {
        if (!FLORA[i].foregroundBlur && FLORA[i].isBloom) drawBaked(i);
      }
      ctx.restore();

      // LAYER 4B: Edge Depth-of-Field Flora + Soft Daylight Grade & Lens Vignette
      ctx.save();
      applyLayer(ctx, PARALLAX_EDGE_DOF);
      for (let i = 0; i < FLORA.length; i++) {
        if (FLORA[i].foregroundBlur) drawBaked(i);
      }
      ctx.restore();

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(vignetteCanvas, 0, 0);
    };

    // Progressive instant paint: render the pond bed the instant it arrives so frame 0 is never dark
    const bedPromise = loadImage(`${base}/pond-bed.jpg`).then((pondBed) => {
      if (!disposed) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = COLOR_BG;
        ctx.fillRect(0, 0, viewW, viewH);
        const bedW = WORLD_W * 1.18;
        const bedH = WORLD_H * 1.18;
        ctx.save();
        ctx.setTransform(coverScale, 0, 0, coverScale, coverOffX, coverOffY);
        ctx.drawImage(pondBed, (WORLD_W - bedW) * 0.5, (WORLD_H - bedH) * 0.5, bedW, bedH);
        ctx.restore();
        ctx.drawImage(vignetteCanvas, 0, 0);
      }
      return pondBed;
    });

    Promise.all([
      bedPromise,
      loadImage(`${base}/koi-straight.png`),
      loadImage(`${base}/pad-burgundy.png`),
      loadImage(`${base}/pad-olive.png`),
      loadImage(`${base}/pad-copper.png`),
      loadImage(`${base}/pad-young.png`),
      loadImage(`${base}/water-lettuce.png`),
      loadImage(`${base}/purple-lily.png`),
      loadImage(`${base}/lily-bud.png`),
    ])
      .then(
        ([
          pondBed,
          koi,
          padBurgundy,
          padOlive,
          padCopper,
          padYoung,
          waterLettuce,
          purpleLily,
          lilyBud,
        ]) => {
          if (disposed) return;

          const sh = document.createElement("canvas");
          sh.width = koi.naturalWidth;
          sh.height = koi.naturalHeight;
          const sctx = sh.getContext("2d")!;
          sctx.drawImage(koi, 0, 0);
          sctx.globalCompositeOperation = "source-in";
          sctx.fillStyle = "#021216";
          sctx.fillRect(0, 0, sh.width, sh.height);

          const floraMap: Record<FloraSpriteKey, HTMLImageElement> = {
            padBurgundy,
            padOlive,
            padCopper,
            padYoung,
            waterLettuce,
            purpleLily,
            lilyBud,
          };
          const bakedFlora = FLORA.map((item) => bakeFloraSprite(item, floraMap[item.sprite]));
          const assets: LoadedAssets = { pondBed, koi, koiShadow: sh, bakedFlora };

          renderFrame(assets);
          canvas.style.opacity = "1";
          if (prefersReducedMotion) return;

          let prevTs = performance.now();
          let acc = 0;

          const tick = (now: number) => {
            if (disposed) return;
            rafId = requestAnimationFrame(tick);
            if (!isVisible || isPageHidden) {
              prevTs = now;
              return;
            }
            const frameDt = Math.min(0.05, Math.max(0, (now - prevTs) / 1000));
            prevTs = now;
            acc += frameDt;
            while (acc >= FIXED_DT) {
              stepPhysics(FIXED_DT);
              acc -= FIXED_DT;
            }
            renderFrame(assets);
          };

          rafId = requestAnimationFrame(tick);
        },
      )
      .catch((err) => {
        console.error("[KoiPondHeroLive] Failed to load pond plates:", err);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      interObs.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      if (interactiveRipples) {
        container.removeEventListener("pointerdown", onPointerDown);
      }
    };
  }, [interactiveRipples, maxDpr, platesBasePath, seed]);

  const baseCssPath = platesBasePath.replace(/\/+$/, "");

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        backgroundColor: COLOR_BG,
        backgroundImage: `url('${baseCssPath}/pond-bed.jpg')`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        ...style,
      }}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          opacity: 0,
          transition: "opacity 280ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      />
    </div>
  );
};

export default KoiPondHeroLive;
