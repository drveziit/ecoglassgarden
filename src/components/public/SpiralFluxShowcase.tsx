"use client";

import React, { useEffect, useMemo, useRef } from "react";
import type { Product } from "@/lib/types";

export interface SpiralPhotoSlide {
  imageUrl: string;
  label: string;
  product?: Product;
}

interface SpiralFluxShowcaseProps {
  slides: SpiralPhotoSlide[];
  onActiveSlideChange?: (index: number) => void;
  onSelectSlide?: (slide: SpiralPhotoSlide) => void;
  stepRequest?: { dir: -1 | 1; seq: number } | null;
}

const VERT_SRC = `
attribute vec2 aUv;
uniform mat4 uProj;
uniform float uRadius;
uniform float uArcSpan;
uniform float uCardHeight;
uniform float uSlant;
uniform float uTheta;
uniform float uCenterY;
uniform float uCamZ;

varying vec2 vUv;
varying float vDepth;
varying float vEdge;

void main() {
  float u = aUv.x - 0.5;
  float v = aUv.y - 0.5;
  float phi = uTheta + u * uArcSpan;

  float x = uRadius * sin(phi);
  float z = uRadius * cos(phi);
  float y = uCenterY + v * uCardHeight - u * uSlant;

  vec4 viewPos = vec4(x, y, z - uCamZ, 1.0);
  gl_Position = uProj * viewPos;

  vUv = aUv;
  vDepth = (z + uRadius) / (2.0 * uRadius); // 0 = far back, 1 = dead front
  vEdge = abs(sin(phi));                    // 1 near curved cylinder limbs
}
`;

const FRAG_SRC = `
precision mediump float;

uniform sampler2D uTex;
uniform float uImgAspect;
uniform float uCardAspect;
uniform float uAlpha;

varying vec2 vUv;
varying float vDepth;
varying float vEdge;

float roundedBoxSdf(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  // Ultra-crisp editorial corners matching Spiral Flux reference
  vec2 centered = (vUv - 0.5) * vec2(uCardAspect, 1.0);
  float d = roundedBoxSdf(centered, vec2(uCardAspect * 0.5, 0.5), 0.009);
  float cornerMask = 1.0 - smoothstep(-0.004, 0.004, d);
  if (cornerMask < 0.01) discard;

  // Object-fit: cover UV calculation (prevents stretching portrait/square/landscape photos)
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  if (uImgAspect > uCardAspect) {
    float scale = uCardAspect / uImgAspect;
    uv.x = (uv.x - 0.5) * scale + 0.5;
  } else {
    float scale = uImgAspect / uCardAspect;
    uv.y = (uv.y - 0.5) * scale + 0.5;
  }

  vec3 texCol = texture2D(uTex, uv).rgb;
  vec3 bgCol = vec3(0.0235, 0.0980, 0.1059); // Forest Abyss #06191B

  if (gl_FrontFacing) {
    // Rich, saturated photographic presence across the full spiral with subtle depth falloff
    float depthShade = mix(0.68, 1.0, smoothstep(0.04, 0.78, vDepth));
    vec3 col = mix(bgCol, texCol, depthShade);
    // Subtle specular sheen along the curved fold rim
    float rim = pow(vEdge, 3.4) * 0.10;
    col += vec3(0.95, 0.94, 0.90) * rim;
    gl_FragColor = vec4(col, cornerMask * uAlpha);
  } else {
    // Soft metallic-glass reverse edge visible where cards wrap around the cylinder sides
    vec3 backCol = mix(texCol * 0.52, vec3(0.09, 0.22, 0.21), 0.42);
    float edgeHighlight = pow(vEdge, 1.9) * 0.28;
    backCol += vec3(0.84, 0.92, 0.88) * edgeHighlight;
    gl_FragColor = vec4(backCol, cornerMask * uAlpha * 0.94);
  }
}
`;

function createPerspectiveMatrix(
  fovRad: number,
  aspect: number,
  near: number,
  far: number,
): Float32Array {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function buildGridMesh(segX: number, segY: number): { uvs: Float32Array; indices: Uint16Array } {
  const uvs: number[] = [];
  for (let y = 0; y <= segY; y++) {
    const v = y / segY;
    for (let x = 0; x <= segX; x++) {
      const u = x / segX;
      uvs.push(u, v);
    }
  }
  const indices: number[] = [];
  const stride = segX + 1;
  for (let y = 0; y < segY; y++) {
    for (let x = 0; x < segX; x++) {
      const a = y * stride + x;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  return { uvs: new Float32Array(uvs), indices: new Uint16Array(indices) };
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader compile error: ${log}`);
  }
  return s;
}

/**
 * Borderless pure-WebGL 3D Cylindrical Helix ("Spiral Flux").
 * Tightly packed curved photo panels with seamless Forest Abyss top & bottom blending.
 */
export function SpiralFluxShowcase({
  slides,
  onActiveSlideChange,
  onSelectSlide,
  stepRequest,
}: SpiralFluxShowcaseProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const onActiveChangeRef = useRef(onActiveSlideChange);
  const onSelectRef = useRef(onSelectSlide);
  onActiveChangeRef.current = onActiveSlideChange;
  onSelectRef.current = onSelectSlide;

  // Ensure at least 10 helical slots for the tight continuous Spiral Flux density
  const helixSlides = useMemo(() => {
    if (slides.length === 0) return [];
    const target = Math.max(10, slides.length);
    const out: Array<SpiralPhotoSlide & { baseIdx: number }> = [];
    for (let i = 0; i < target; i++) {
      const baseIdx = i % slides.length;
      out.push({ ...slides[baseIdx], baseIdx });
    }
    return out;
  }, [slides]);

  const phaseRef = useRef(0);
  const targetPhaseRef = useRef<number | null>(null);
  const velocityRef = useRef(0);
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartYRef = useRef(0);
  const dragStartPhaseRef = useRef(0);
  const lastReportedIdxRef = useRef(0);

  useEffect(() => {
    if (!stepRequest || helixSlides.length === 0) return;
    const base = targetPhaseRef.current ?? phaseRef.current;
    targetPhaseRef.current = Math.round(base) + stepRequest.dir;
    velocityRef.current = 0;
  }, [stepRequest, helixSlides.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || helixSlides.length === 0) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const mesh = buildGridMesh(30, 10);
    const uvBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    const aUv = gl.getAttribLocation(prog, "aUv");
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

    const uProj = gl.getUniformLocation(prog, "uProj");
    const uRadius = gl.getUniformLocation(prog, "uRadius");
    const uArcSpan = gl.getUniformLocation(prog, "uArcSpan");
    const uCardHeight = gl.getUniformLocation(prog, "uCardHeight");
    const uSlant = gl.getUniformLocation(prog, "uSlant");
    const uTheta = gl.getUniformLocation(prog, "uTheta");
    const uCenterY = gl.getUniformLocation(prog, "uCenterY");
    const uCamZ = gl.getUniformLocation(prog, "uCamZ");
    const uTex = gl.getUniformLocation(prog, "uTex");
    const uImgAspect = gl.getUniformLocation(prog, "uImgAspect");
    const uCardAspect = gl.getUniformLocation(prog, "uCardAspect");
    const uAlpha = gl.getUniformLocation(prog, "uAlpha");

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    const texMap = new Map<string, { tex: WebGLTexture; aspect: number }>();
    const uniqueUrls = Array.from(new Set(helixSlides.map((s) => s.imageUrl)));

    let disposed = false;
    let texturesRequested = false;

    for (const url of uniqueUrls) {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([14, 38, 36, 255]),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      texMap.set(url, { tex, aspect: 1.33 });
    }

    const loadTexturesNow = () => {
      if (texturesRequested || disposed) return;
      texturesRequested = true;
      for (const url of uniqueUrls) {
        const entry = texMap.get(url);
        if (!entry) continue;
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.decoding = "async";
        img.onload = () => {
          if (disposed) return;
          entry.aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
          gl.bindTexture(gl.TEXTURE_2D, entry.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          if (prefersReducedMotion) renderScene(phaseRef.current);
        };
        img.src = url;
      }
    };

    // Refined, slightly more compact curved panels & narrower cylinder radius for generous side breathing room
    const RADIUS = 1.72;
    const ARC_SPAN = 0.80;     // ~45.8° curved cylindrical wrap per panel
    const CARD_HEIGHT = 1.00;
    const CARD_ASPECT = (RADIUS * ARC_SPAN) / CARD_HEIGHT; // ~1.38 editorial landscape ratio
    const SLANT = 0.11;        // Subtle helical tilt matching reference
    const THETA_STEP = 1.10;   // ~63° azimuth step -> tight overlapping wraps
    const Y_STEP = 0.35;       // Tight vertical pitch scaled cleanly to smaller card height
    const CAM_Z = 6.85;
    const FOV_RAD = (38 * Math.PI) / 180;
    const N = helixSlides.length;
    const HALF_N = N * 0.5;
    const AUTO_DRIFT_SPEED = 0.085; // Calm, unhurried gallery drift

    let viewW = 800;
    let viewH = 680;
    let projMatrix = createPerspectiveMatrix(FOV_RAD, viewW / viewH, 0.1, 30);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      viewW = Math.max(1, Math.round(rect.width * dpr));
      viewH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== viewW || canvas.height !== viewH) {
        canvas.width = viewW;
        canvas.height = viewH;
      }
      gl.viewport(0, 0, viewW, viewH);
      projMatrix = createPerspectiveMatrix(FOV_RAD, viewW / viewH, 0.1, 30);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let projectedCards: Array<{
      slotIdx: number;
      relSlot: number;
      sx: number;
      sy: number;
    }> = [];

    const renderScene = (phase: number) => {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(uProj, false, projMatrix);
      gl.uniform1f(uRadius, RADIUS);
      gl.uniform1f(uArcSpan, ARC_SPAN);
      gl.uniform1f(uCardHeight, CARD_HEIGHT);
      gl.uniform1f(uSlant, SLANT);
      gl.uniform1f(uCamZ, CAM_Z);
      gl.uniform1f(uCardAspect, CARD_ASPECT);
      gl.uniform1i(uTex, 0);

      const drawList: Array<{
        slotIdx: number;
        rel: number;
        theta: number;
        y: number;
        zCenter: number;
        alpha: number;
      }> = [];

      let bestSlot = 0;
      let bestAbsRel = Infinity;

      for (let i = 0; i < N; i++) {
        let rel = ((i - phase) % N + N) % N;
        if (rel >= HALF_N) rel -= N;

        if (Math.abs(rel) < bestAbsRel) {
          bestAbsRel = Math.abs(rel);
          bestSlot = i;
        }

        const theta = rel * THETA_STEP;
        const y = -rel * Y_STEP;
        const zCenter = RADIUS * Math.cos(theta);

        // Soft fade out strictly at top/bottom helix horizon so wrapping is completely invisible
        const edgeFade = 1 - Math.max(0, Math.min(1, (Math.abs(rel) - (HALF_N - 1.1)) / 1.0));
        if (edgeFade <= 0.01) continue;

        drawList.push({ slotIdx: i, rel, theta, y, zCenter, alpha: edgeFade });
      }

      drawList.sort((a, b) => a.zCenter - b.zCenter);

      const nextProjected: typeof projectedCards = [];
      const f = 1 / Math.tan(FOV_RAD * 0.5);
      const aspect = viewW / viewH;

      for (const item of drawList) {
        const slide = helixSlides[item.slotIdx];
        const texEntry = texMap.get(slide.imageUrl);
        if (!texEntry) continue;

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texEntry.tex);
        gl.uniform1f(uImgAspect, texEntry.aspect);
        gl.uniform1f(uTheta, item.theta);
        gl.uniform1f(uCenterY, item.y);
        gl.uniform1f(uAlpha, item.alpha);

        gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);

        const cx = RADIUS * Math.sin(item.theta);
        const cz = item.zCenter - CAM_Z;
        if (cz < -0.5 && item.zCenter > 0) {
          const ndcX = (cx * (f / aspect)) / -cz;
          const ndcY = (item.y * f) / -cz;
          nextProjected.push({
            slotIdx: item.slotIdx,
            relSlot: item.rel,
            sx: (ndcX + 1) * 0.5,
            sy: (1 - ndcY) * 0.5,
          });
        }
      }
      projectedCards = nextProjected;

      const baseIdx = helixSlides[bestSlot]?.baseIdx ?? 0;
      if (baseIdx !== lastReportedIdxRef.current) {
        lastReportedIdxRef.current = baseIdx;
        onActiveChangeRef.current?.(baseIdx);
      }
    };

    const onCanvasClick = (e: MouseEvent) => {
      if (dragMovedRef.current) return;
      const rect = wrap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);

      let picked: (typeof projectedCards)[number] | null = null;
      let bestScore = Infinity;
      for (const c of projectedCards) {
        const dist = Math.hypot((c.sx - nx) * 1.05, (c.sy - ny) * 1.25);
        if (dist < 0.24 && dist < bestScore) {
          bestScore = dist;
          picked = c;
        }
      }
      if (!picked) return;
      if (Math.abs(picked.relSlot) < 0.38) {
        onSelectRef.current?.(helixSlides[picked.slotIdx]);
      } else {
        targetPhaseRef.current = phaseRef.current + picked.relSlot;
        velocityRef.current = 0;
      }
    };
    canvas.addEventListener("click", onCanvasClick);

    // Defer WebGL texture fetch until near viewport & pause draw loop when off-screen -> 0% off-screen GPU!
    let isVisible = false;
    let isPageHidden = typeof document !== "undefined" ? document.hidden : false;

    const preloadIo = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadTexturesNow();
          preloadIo.disconnect();
        }
      },
      { rootMargin: "650px 0px", threshold: 0.01 },
    );
    preloadIo.observe(wrap);

    const visIo = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? false;
        if (isVisible) loadTexturesNow();
      },
      { rootMargin: "180px 0px", threshold: 0.01 },
    );
    visIo.observe(wrap);

    const onVisChange = () => {
      isPageHidden = document.hidden;
    };
    document.addEventListener("visibilitychange", onVisChange);

    renderScene(phaseRef.current);

    if (prefersReducedMotion) {
      return () => {
        disposed = true;
        canvas.removeEventListener("click", onCanvasClick);
        ro.disconnect();
        preloadIo.disconnect();
        visIo.disconnect();
        document.removeEventListener("visibilitychange", onVisChange);
        for (const t of texMap.values()) gl.deleteTexture(t.tex);
        gl.deleteBuffer(uvBuf);
        gl.deleteBuffer(idxBuf);
        gl.deleteProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      };
    }

    let rafId = 0;
    let prevTs = performance.now();

    const tick = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);

      if (!isVisible || isPageHidden) {
        prevTs = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      prevTs = now;

      if (!draggingRef.current) {
        if (targetPhaseRef.current !== null) {
          const diff = targetPhaseRef.current - phaseRef.current;
          phaseRef.current += diff * (1 - Math.exp(-dt * 5.2));
          if (Math.abs(diff) < 0.002) {
            phaseRef.current = targetPhaseRef.current;
            targetPhaseRef.current = null;
          }
        } else if (Math.abs(velocityRef.current) > 0.005) {
          phaseRef.current += velocityRef.current * dt;
          velocityRef.current *= Math.exp(-dt * 4.2);
        } else {
          velocityRef.current = 0;
          phaseRef.current += AUTO_DRIFT_SPEED * dt;
        }
      }

      renderScene(phaseRef.current);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("click", onCanvasClick);
      ro.disconnect();
      preloadIo.disconnect();
      visIo.disconnect();
      document.removeEventListener("visibilitychange", onVisChange);
      for (const t of texMap.values()) gl.deleteTexture(t.tex);
      gl.deleteBuffer(uvBuf);
      gl.deleteBuffer(idxBuf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [helixSlides]);

  return (
    <div
      ref={wrapRef}
      className="relative h-[34rem] w-full cursor-grab select-none overflow-hidden active:cursor-grabbing sm:h-[40rem] lg:h-[44rem]"
      onMouseLeave={() => {
        draggingRef.current = false;
      }}
      onPointerDown={(e) => {
        draggingRef.current = true;
        dragMovedRef.current = false;
        dragStartXRef.current = e.clientX;
        dragStartYRef.current = e.clientY;
        dragStartPhaseRef.current = phaseRef.current;
        targetPhaseRef.current = null;
        velocityRef.current = 0;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - dragStartXRef.current;
        const dy = e.clientY - dragStartYRef.current;
        if (Math.hypot(dx, dy) > 6) dragMovedRef.current = true;
        const prev = phaseRef.current;
        phaseRef.current = dragStartPhaseRef.current - dy * 0.0052 - dx * 0.0032;
        velocityRef.current = (phaseRef.current - prev) * 26;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      role="region"
      aria-label="3D Spiral Flux Product Showcase"
    >
      {/* Borderless WebGL 3D Spiral Canvas */}
      <canvas ref={canvasRef} className="relative z-10 block h-full w-full" />

      {/* Seamless Forest Abyss top blending veil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-32 sm:h-36"
        style={{
          background:
            "linear-gradient(to bottom, #06191b 0%, rgba(6, 25, 27, 0.88) 32%, rgba(6, 25, 27, 0.35) 68%, rgba(6, 25, 27, 0) 100%)",
        }}
      />

      {/* Seamless Forest Abyss bottom blending veil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-32 sm:h-36"
        style={{
          background:
            "linear-gradient(to top, #06191b 0%, rgba(6, 25, 27, 0.88) 32%, rgba(6, 25, 27, 0.35) 68%, rgba(6, 25, 27, 0) 100%)",
        }}
      />
    </div>
  );
}
