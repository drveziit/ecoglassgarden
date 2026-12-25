"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import type { Category, ContactContent, Product } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/validation";

/**
 * HorizonX "Image Wheel 3D" exact settings (commercial license — adapted for EcoGlass Garden Collections).
 * Source: https://horizonx.so/tools/image-wheel-3d
 */
export const IMAGE_WHEEL_3D_SETTINGS = {
  uniqueCount: 9,
  ringCycles: 3,        // 9 collections x 3 cycles = 27 tightly fanned radial cards around the 360° wheel
  cardSize: 180,        // px (square around ring)
  cornerRadius: 10,     // px
  ringRadius: 390,      // px
  elevationTiltDeg: 20, // degrees
  centerOpening: 0.44,  // front parting gap strength
  centerWidth: 1.5,     // front active card width multiplier (180px -> 270px)
  centerScale: 1.25,    // front active card scale multiplier
  depthShade: 0.16,     // back-depth shading strength
  autoRotate: 10,       // auto-rotate speed multiplier
} as const;

const COLLECTION_STUDIO_IMAGES: Record<string, string> = {
  "ornamental-fish": "/images/collections/ornamental-fish.jpg",
  "custom-aquariums": "/images/collections/custom-aquariums.jpg",
  "planted-aquariums": "/images/collections/planted-aquariums.jpg",
  driftwood: "/images/collections/driftwood.jpg",
  hardscape: "/images/collections/hardscape.jpg",
  "aquatic-plants": "/images/collections/aquatic-plants.jpg",
  accessories: "/images/collections/accessories.jpg",
  equipment: "/images/collections/equipment.jpg",
  aquascaping: "/images/collections/aquascaping.jpg",
};

const FALLBACK_ARRAY = [
  "/images/collections/ornamental-fish.jpg",
  "/images/collections/custom-aquariums.jpg",
  "/images/collections/planted-aquariums.jpg",
  "/images/collections/driftwood.jpg",
  "/images/collections/hardscape.jpg",
  "/images/collections/aquatic-plants.jpg",
  "/images/collections/accessories.jpg",
  "/images/collections/equipment.jpg",
  "/images/collections/aquascaping.jpg",
];

function wrapPi(rad: number): number {
  let a = (rad + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

interface CollectionImageWheel3DProps {
  categories: Category[];
  products: Product[];
  contact: ContactContent;
  selectedSlug: string;
  onExploreCategory: (slug: string) => void;
}

export function CollectionImageWheel3D({
  categories,
  products,
  contact,
  selectedSlug,
  onExploreCategory,
}: CollectionImageWheel3DProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const innerCounterRefs = useRef<Array<HTMLDivElement | null>>([]);
  const overlayCounterRefs = useRef<Array<HTMLDivElement | null>>([]);
  const shadeRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [activeSlot, setActiveSlot] = useState(0);
  const activeSlotRef = useRef(0);

  const angleRef = useRef(0);
  const targetAngleRef = useRef<number | null>(null);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartAngleRef = useRef(0);
  const dragMovedRef = useRef(false);
  const fitScaleRef = useRef(1);

  const baseItems = useMemo(() => {
    const productImageByCat = new Map<string, string>();
    for (const p of products) {
      if (!productImageByCat.has(p.category_id) && p.images[0]?.storage_path) {
        productImageByCat.set(p.category_id, p.images[0].storage_path);
      }
    }
    return categories.map((cat, idx) => ({
      cat,
      baseIdx: idx,
      count: products.filter((p) => p.category_id === cat.id).length,
      imageUrl:
        cat.image_url?.trim() ||
        COLLECTION_STUDIO_IMAGES[cat.slug] ||
        productImageByCat.get(cat.id) ||
        FALLBACK_ARRAY[idx % FALLBACK_ARRAY.length],
    }));
  }, [categories, products]);

  // Repeat the 9 collections across 3 cycles (27 slots) so the radial ring forms the dense,
  // seamless 360° fanned horseshoe from the HorizonX Image Wheel 3D design.
  const wheelSlots = useMemo(() => {
    if (baseItems.length === 0) return [];
    const cycles = baseItems.length >= 18 ? 1 : IMAGE_WHEEL_3D_SETTINGS.ringCycles;
    const out: Array<(typeof baseItems)[number] & { slotKey: string; slotIdx: number }> = [];
    let s = 0;
    for (let c = 0; c < cycles; c++) {
      for (const item of baseItems) {
        out.push({ ...item, slotKey: `${item.cat.id}-c${c}`, slotIdx: s++ });
      }
    }
    return out;
  }, [baseItems]);

  const totalSlots = Math.max(1, wheelSlots.length);
  const uniqueCount = Math.max(1, baseItems.length);

  const focusSlot = useCallback(
    (slotIdx: number) => {
      const slotStep = (Math.PI * 2) / totalSlots;
      const desired = -slotIdx * slotStep;
      const cur = angleRef.current;
      const delta = wrapPi(desired - cur);
      targetAngleRef.current = cur + delta;
      velocityRef.current = 0;
    },
    [totalSlots],
  );

  const focusCollectionIndex = useCallback(
    (catIdx: number) => {
      // Pick the nearest cycle copy of `catIdx` to the current front slot
      let bestSlot = catIdx;
      let bestDist = Infinity;
      for (let i = 0; i < wheelSlots.length; i++) {
        if (wheelSlots[i].baseIdx === catIdx) {
          let d = Math.abs(i - activeSlotRef.current);
          if (d > totalSlots / 2) d = totalSlots - d;
          if (d < bestDist) {
            bestDist = d;
            bestSlot = i;
          }
        }
      }
      focusSlot(bestSlot);
    },
    [focusSlot, totalSlots, wheelSlots],
  );

  const stepBy = useCallback(
    (deltaSlots: number) => {
      const next = (activeSlotRef.current + deltaSlots + totalSlots) % totalSlots;
      focusSlot(next);
    },
    [focusSlot, totalSlots],
  );

  useEffect(() => {
    const stage = stageRef.current;
    const rig = rigRef.current;
    if (!stage || !rig) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const {
      cardSize,
      ringRadius,
      elevationTiltDeg,
      centerOpening,
      centerWidth,
      centerScale,
      depthShade,
      autoRotate,
    } = IMAGE_WHEEL_3D_SETTINGS;

    const slotAngle = (Math.PI * 2) / totalSlots;
    // Front opening half-angle calibrated from centerOpening (0.44) so the 1.5x-wide active card
    // sits cleanly inside the parted bay with crisp clearance on both left and right sides.
    const openingGapRad = centerOpening * 1.82; // ~0.80 rad (~46° each side)
    const partSharpness = slotAngle * 0.90;
    const autoRadPerSec = autoRotate * 0.0052; // Serene, slow gallery glide (~4.5s per collection)

    const updateFitScale = () => {
      const rect = stage.getBoundingClientRect();
      const tiltSin = Math.sin((elevationTiltDeg * Math.PI) / 180);
      const neededW = ringRadius * 2 + cardSize * 1.55;
      const neededH = ringRadius * 2 * tiltSin + cardSize * centerScale + 130;
      const maxScale = window.innerWidth >= 768 ? 0.82 : 0.9;
      fitScaleRef.current = Math.max(0.36, Math.min(maxScale, rect.width / neededW, rect.height / neededH));
    };

    updateFitScale();
    const ro = new ResizeObserver(updateFitScale);
    ro.observe(stage);

    // Pause 3D wheel rAF completely when off-screen or tab is hidden -> 0% idle CPU/GPU!
    let isVisible = true;
    let isPageHidden = typeof document !== "undefined" ? document.hidden : false;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "160px 0px", threshold: 0.01 },
    );
    io.observe(stage);
    const onVisChange = () => {
      isPageHidden = document.hidden;
    };
    document.addEventListener("visibilitychange", onVisChange);

    // Per-slot dirty caches: ZERO layout width/margin mutations ever! Pure GPU scale3d + counter-scale.
    const lastInvW = new Float32Array(totalSlots).fill(1);
    const lastZ = new Int32Array(totalSlots).fill(-99999);
    const lastFront = new Uint8Array(totalSlots).fill(2);
    const lastShade = new Float32Array(totalSlots).fill(-1);

    // Keep the entire 3D ring dead-centered inside the stage with exact 20° elevation tilt
    rig.style.transform = `perspective(1250px) rotateX(${-elevationTiltDeg}deg)`;

    const layoutWheel = (wheelAngle: number) => {
      const fit = fitScaleRef.current;
      const R = ringRadius * fit;

      let closestSlot = 0;
      let closestAbs = Infinity;

      for (let i = 0; i < totalSlots; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const baseTheta = wrapPi(i * slotAngle + wheelAngle);
        const absBase = Math.abs(baseTheta);
        if (absBase < closestAbs) {
          closestAbs = absBase;
          closestSlot = i;
        }

        // Smooth front focus bell: 1.0 at dead center, fading smoothly into the ring on immediate neighbors
        const frontBell = Math.exp(-(baseTheta * baseTheta) / (2 * Math.pow(slotAngle * 0.50, 2)));

        // Seamless C-infinity parting mapping:
        // theta = 0 -> 0° (dead center), immediate neighbors push smoothly to ~±42°, back ±180° stays exact ±180°
        const partedTheta =
          baseTheta * (1 - openingGapRad / Math.PI) +
          openingGapRad * Math.tanh(baseTheta / Math.max(0.06, partSharpness));

        // 3D ring position on horizontal XZ plane (elevated 20° by parent rig)
        const x = R * Math.sin(partedTheta);
        const z = R * Math.cos(partedTheta) + frontBell * 48 * fit;
        const y = frontBell * 4 * fit;

        // Radially fanned horseshoe yaw:
        // 0° face-on at front -> ~±18° at front flanks -> ±90° edge-on blades at back center!
        const radialYawRad = (partedTheta * 0.5) * (1 - frontBell * 0.92);
        const yawDeg = (radialYawRad * 180) / Math.PI;

        // Counter-tilt X ONLY on the active front card so it faces the viewer upright & crystal clear
        const counterTiltX = elevationTiltDeg * frontBell;

        // Pure-GPU centerWidth (1.5x) & centerScale (1.25x) morph -> ZERO DOM layout reflows!
        const widthFactor = frontBell < 0.003 ? 1 : 1 + (centerWidth - 1) * frontBell;
        const scaleY = fit * (1 + (centerScale - 1) * frontBell);
        const scaleX = scaleY * widthFactor;

        const depthNorm = (1 - Math.cos(partedTheta)) * 0.5; // 0 front -> 1 back
        const zIndex = Math.round(500 + z * 0.9 + frontBell * 160);

        el.style.transform =
          `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) ` +
          `rotateY(${yawDeg.toFixed(2)}deg) rotateX(${counterTiltX.toFixed(2)}deg) ` +
          `scale3d(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}, 1)`;

        // Counter-scale inner photo stage (centered) & text overlay (left-anchored) so neither clips nor stretches!
        const invW = 1 / widthFactor;
        if (Math.abs(invW - lastInvW[i]) > 0.002) {
          lastInvW[i] = invW;
          const t = invW === 1 ? "" : `scaleX(${invW.toFixed(4)})`;
          const inner = innerCounterRefs.current[i];
          if (inner) inner.style.transform = t;
          const overlay = overlayCounterRefs.current[i];
          if (overlay) overlay.style.transform = t;
        }

        if (zIndex !== lastZ[i]) {
          lastZ[i] = zIndex;
          el.style.zIndex = String(zIndex);
        }

        const isHighlighted = frontBell > 0.55 ? 1 : 0;
        if (isHighlighted !== lastFront[i]) {
          lastFront[i] = isHighlighted;
          el.style.borderColor = isHighlighted
            ? "rgba(243, 239, 230, 0.56)"
            : "rgba(243, 239, 230, 0.22)";
        }

        const shadeEl = shadeRefs.current[i];
        if (shadeEl) {
          // Exact depthShade = 0.16 scaling from front (0) to back (1)
          const shadeAlpha = Math.max(0, Math.min(0.75, depthNorm * depthShade * 2.4));
          if (Math.abs(shadeAlpha - lastShade[i]) > 0.008) {
            lastShade[i] = shadeAlpha;
            shadeEl.style.opacity = shadeAlpha.toFixed(3);
          }
        }
      }

      if (closestSlot !== activeSlotRef.current) {
        activeSlotRef.current = closestSlot;
        setActiveSlot(closestSlot);
      }
    };

    layoutWheel(angleRef.current);
    if (prefersReducedMotion) {
      return () => {
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", onVisChange);
      };
    }

    let disposed = false;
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

      if (!isDraggingRef.current) {
        if (targetAngleRef.current !== null) {
          const diff = targetAngleRef.current - angleRef.current;
          angleRef.current += diff * (1 - Math.exp(-dt * 9.5));
          if (Math.abs(diff) < 0.0012) {
            angleRef.current = targetAngleRef.current;
            targetAngleRef.current = null;
          }
        } else if (Math.abs(velocityRef.current) > 0.002) {
          angleRef.current += velocityRef.current * dt;
          velocityRef.current *= Math.exp(-dt * 4.5);
        } else {
          velocityRef.current = 0;
          angleRef.current -= autoRadPerSec * dt;
        }
      }

      layoutWheel(angleRef.current);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [totalSlots]);

  const activeItem = wheelSlots[activeSlot] ?? wheelSlots[0];
  const activeBaseIdx = activeItem?.baseIdx ?? 0;

  return (
    <div className="relative w-full">
      {/* Centered 3D Wheel Stage */}
      <div
        ref={stageRef}
        className="relative mx-auto h-[26rem] w-full max-w-6xl cursor-grab select-none overflow-hidden active:cursor-grabbing sm:h-[31rem] lg:h-[34rem]"
        role="region"
        aria-roledescription="carousel"
        aria-label="Image Wheel 3D — Aquatic Collections"
        tabIndex={0}
        onMouseLeave={() => {
          isDraggingRef.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            stepBy(-1);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            stepBy(1);
          }
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("a, [data-wheel-control]")) return;
          isDraggingRef.current = true;
          dragMovedRef.current = false;
          dragStartXRef.current = e.clientX;
          dragStartAngleRef.current = angleRef.current;
          targetAngleRef.current = null;
          velocityRef.current = 0;
        }}
        onPointerMove={(e) => {
          if (!isDraggingRef.current) return;
          const dx = e.clientX - dragStartXRef.current;
          if (Math.abs(dx) > 6) dragMovedRef.current = true;
          const prev = angleRef.current;
          angleRef.current = dragStartAngleRef.current + dx * 0.0036;
          velocityRef.current = (angleRef.current - prev) * 28;
        }}
        onPointerUp={() => {
          isDraggingRef.current = false;
        }}
        onPointerCancel={() => {
          isDraggingRef.current = false;
        }}
      >
        {/* Left / Right Floating Liquid Glass Arrows */}
        <m.button
          type="button"
          data-wheel-control="prev"
          onClick={() => stepBy(-1)}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 420, damping: 26 }}
          aria-label="Previous collection"
          className="liquid-glass liquid-glass-btn absolute left-3 top-1/2 z-[900] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full sm:left-5"
        >
          <ChevronLeft className="relative z-10 h-5 w-5" />
        </m.button>

        <m.button
          type="button"
          data-wheel-control="next"
          onClick={() => stepBy(1)}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 420, damping: 26 }}
          aria-label="Next collection"
          className="liquid-glass liquid-glass-btn absolute right-3 top-1/2 z-[900] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full sm:right-5"
        >
          <ChevronRight className="relative z-10 h-5 w-5" />
        </m.button>

        {/* Dead-Centered 3D Tilted Ring Container */}
        <div
          ref={rigRef}
          className="absolute left-1/2 top-[40%] h-0 w-0"
          style={{
            transformStyle: "preserve-3d",
            transform: `perspective(1250px) rotateX(${-IMAGE_WHEEL_3D_SETTINGS.elevationTiltDeg}deg)`,
          }}
        >
          {wheelSlots.map((item, slotIdx) => {
            const isFront = slotIdx === activeSlot;
            return (
              <button
                key={item.slotKey}
                ref={(el) => {
                  cardRefs.current[slotIdx] = el;
                }}
                type="button"
                onClick={() => {
                  if (dragMovedRef.current) return;
                  if (slotIdx === activeSlotRef.current) {
                    onExploreCategory(item.cat.slug);
                  } else {
                    focusSlot(slotIdx);
                  }
                }}
                aria-label={
                  isFront
                    ? `Explore ${item.cat.name} in showcase`
                    : `Rotate ${item.cat.name} to front`
                }
                className="liquid-glass-card group absolute left-0 top-0 overflow-hidden p-0 text-left focus:outline-none"
                style={{
                  width: `${IMAGE_WHEEL_3D_SETTINGS.cardSize}px`,
                  height: `${IMAGE_WHEEL_3D_SETTINGS.cardSize}px`,
                  marginLeft: `${-IMAGE_WHEEL_3D_SETTINGS.cardSize * 0.5}px`,
                  marginTop: `${-IMAGE_WHEEL_3D_SETTINGS.cardSize * 0.5}px`,
                  borderRadius: `${IMAGE_WHEEL_3D_SETTINGS.cornerRadius}px`,
                  backfaceVisibility: "visible",
                  willChange: "transform",
                }}
              >
                <div
                  className="relative h-full w-full overflow-hidden"
                  style={{ backgroundColor: "#06191b" }}
                >
                  {/* 1.5x-wide centered counter-scaled stage: stays 1:1 unstretched at both 1.0x ring & 1.5x front focus! */}
                  <div
                    ref={(el) => {
                      innerCounterRefs.current[slotIdx] = el;
                    }}
                    className="relative h-full"
                    style={{
                      width: `${IMAGE_WHEEL_3D_SETTINGS.cardSize * IMAGE_WHEEL_3D_SETTINGS.centerWidth}px`,
                      marginLeft: `${-(IMAGE_WHEEL_3D_SETTINGS.cardSize * (IMAGE_WHEEL_3D_SETTINGS.centerWidth - 1)) * 0.5}px`,
                      transformOrigin: "center center",
                    }}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.cat.name}
                      draggable={false}
                      loading={slotIdx < 3 || slotIdx >= totalSlots - 2 ? "eager" : "lazy"}
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(6, 25, 27, 0.92) 0%, rgba(6, 25, 27, 0.45) 58%, rgba(6, 25, 27, 0) 100%)",
                      }}
                    />

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(150deg, rgba(243, 239, 230, 0.18) 0%, rgba(243, 239, 230, 0) 42%)",
                      }}
                    />
                  </div>

                  {/* Left-anchored counter-scaled badge & title overlay: 100% unclipped on flanks AND unstretched at 1.5x front! */}
                  <div
                    ref={(el) => {
                      overlayCounterRefs.current[slotIdx] = el;
                    }}
                    className="pointer-events-none absolute inset-y-0 left-0 w-full"
                    style={{ transformOrigin: "left center" }}
                  >
                    <span
                      className="absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-medium tracking-wider"
                      style={{
                        backgroundColor: "rgba(6, 25, 27, 0.78)",
                        color: "var(--accent-aquatic-sage)",
                        border: "1px solid rgba(243, 239, 230, 0.18)",
                      }}
                    >
                      {String(item.baseIdx + 1).padStart(2, "0")}
                    </span>

                    <div className="absolute inset-x-0 bottom-0 p-3">
                      <p
                        className="font-display text-base font-semibold leading-tight"
                        style={{
                          color: "var(--text-natural-ivory)",
                          textShadow: "0 2px 10px rgba(2, 12, 14, 0.9)",
                        }}
                      >
                        {item.cat.name}
                      </p>
                      <p
                        className="mt-0.5 text-[10px] tracking-wide"
                        style={{ color: "var(--accent-aquatic-sage)" }}
                      >
                        {item.count > 0 ? `${item.count} curated` : "By personal enquiry"}
                      </p>
                    </div>
                  </div>

                  {/* Depth Shade Overlay (depthShade = 0.16) */}
                  <div
                    ref={(el) => {
                      shadeRefs.current[slotIdx] = el;
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: "#031012", opacity: 0 }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Centered Liquid Glass Active Collection Bar */}
      {activeItem ? (
        <div className="mx-auto mt-2 max-w-2xl">
          <div className="liquid-glass rounded-3xl px-5 py-4 sm:px-7 sm:py-5">
            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <AnimatePresence mode="wait" initial={false}>
                  <m.div
                    key={activeItem.cat.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="text-[11px] font-medium tabular-nums tracking-[0.2em]"
                        style={{ color: "var(--accent-driftwood)" }}
                      >
                        {String(activeBaseIdx + 1).padStart(2, "0")} / {String(uniqueCount).padStart(2, "0")}
                      </span>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: "rgba(126, 181, 160, 0.14)",
                          color: "var(--accent-aquatic-sage)",
                          border: "1px solid rgba(126, 181, 160, 0.26)",
                        }}
                      >
                        {activeItem.count > 0 ? `${activeItem.count} listed` : "By enquiry"}
                      </span>
                    </div>
                    <h3
                      className="font-display mt-1 text-2xl font-semibold sm:text-3xl"
                      style={{ color: "var(--text-natural-ivory)" }}
                    >
                      {activeItem.cat.name}
                    </h3>
                    <p
                      className="mt-1.5 text-xs leading-relaxed sm:text-sm"
                      style={{ color: "var(--text-mist-grey)" }}
                    >
                      {activeItem.cat.description}
                    </p>
                  </m.div>
                </AnimatePresence>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <m.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 420, damping: 26 }}
                  onClick={() => onExploreCategory(activeItem.cat.slug)}
                  className="liquid-glass-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold"
                >
                  <span>
                    {selectedSlug === activeItem.cat.slug ? "Showing All" : "Explore"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </m.button>
                <m.a
                  href={buildWhatsAppUrl(contact.whatsappNumber, {
                    categoryName: activeItem.cat.name,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: "spring", stiffness: 420, damping: 26 }}
                  aria-label={`Enquire about ${activeItem.cat.name} on WhatsApp`}
                  className="liquid-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ border: "1px solid rgba(243, 239, 230, 0.24)" }}
                >
                  <MessageCircle
                    className="h-4 w-4"
                    style={{ color: "var(--accent-aquatic-sage)" }}
                  />
                </m.a>
              </div>
            </div>
          </div>

          {/* 9-Collection Indicator Pills */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            {baseItems.map((item) => {
              const active = item.baseIdx === activeBaseIdx;
              return (
                <button
                  key={item.cat.id}
                  type="button"
                  onClick={() => focusCollectionIndex(item.baseIdx)}
                  aria-label={`Rotate to ${item.cat.name}`}
                  className="h-1.5 rounded-full transition-all duration-300"
                  style={{
                    width: active ? "28px" : "8px",
                    backgroundColor: active
                      ? "var(--accent-aquatic-sage)"
                      : "rgba(243, 239, 230, 0.22)",
                  }}
                />
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
