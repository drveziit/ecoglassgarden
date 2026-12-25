"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import gsap from "gsap";
import { ArrowUpRight } from "lucide-react";
import { ensureGsapRegistered, smoothScrollToId } from "@/components/motion/MotionProvider";
import type {
  AboutContent,
  BusinessInfoContent,
  Category,
  ServiceItemContent,
  ServicesContent,
} from "@/lib/types";

interface ServicesAndAboutProps {
  categories: Category[];
  services?: ServicesContent;
  about: AboutContent;
  businessInfo: BusinessInfoContent;
}

const DEFAULT_SERVICES: ServiceItemContent[] = [
  {
    index: "01",
    title: "Custom Aquariums",
    tag: "Bespoke Rimless & Nano Builds",
    description:
      "Tailored rimless glass tanks and cylindrical desktop ecosystems matched to your room proportions, natural light, and daily calm.",
    image: "/images/showcase/rectangular-interior.jpg",
    categorySlug: "custom-aquariums",
  },
  {
    index: "02",
    title: "Natural Aquascaping",
    tag: "Driftwood & Hardscape Layouts",
    description:
      "Organic underwater landscapes sculpted with cured natural driftwood, layered Seiryu & Dragon stone, and living emerald moss.",
    image: "/images/collections/aquascaping.jpg",
    categorySlug: "aquascaping",
  },
  {
    index: "03",
    title: "Planted Ecosystems",
    tag: "Paludariums & Live Flora",
    description:
      "Open-top fern paludariums and lush planted tanks balancing emergent foliage, fertile aquasoils, and thriving submerged stems.",
    image: "/images/showcase/paludarium-interior.jpg",
    categorySlug: "planted-aquariums",
  },
  {
    index: "04",
    title: "Ornamental Fish",
    tag: "Sourcing & Compatibility",
    description:
      "Personal guidance on peaceful freshwater species pairings, water conditioning, and responsibly sourced ornamental fish.",
    image: "/images/collections/ornamental-fish.jpg",
    categorySlug: "ornamental-fish",
  },
  {
    index: "05",
    title: "Setup & Lighting",
    tag: "Filtration, LED & Care",
    description:
      "Curated quiet filtration, full-spectrum plant LEDs, glass lily pipes, substrates, and ongoing aquascaping care guidance.",
    image: "/images/collections/equipment.jpg",
    categorySlug: "equipment",
  },
];

const WORKFLOW_STEPS = [
  { step: "01", label: "Discover", desc: "Browse collections & real setups" },
  { step: "02", label: "Explore", desc: "Inspect specs & spiral works" },
  { step: "03", label: "Enquire", desc: "Message WhatsApp or submit form" },
  { step: "04", label: "Discuss", desc: "Personal guidance & quotation" },
  { step: "05", label: "Confirm", desc: "Agree sourcing & schedule" },
  { step: "06", label: "Fulfil", desc: "Arranged directly with you" },
];

export function ServicesAndAbout({
  categories,
  services,
  about,
  businessInfo,
}: ServicesAndAboutProps) {
  const serviceItems =
    services?.items && services.items.length > 0 ? services.items : DEFAULT_SERVICES;

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mobileOpenIdx, setMobileOpenIdx] = useState<number | null>(null);

  const servicesSectionRef = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const aboutSectionRef = useRef<HTMLElement | null>(null);
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const quickXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickYRef = useRef<gsap.QuickToFunc | null>(null);
  const quickRotRef = useRef<gsap.QuickToFunc | null>(null);
  const lastCursorXRef = useRef<number | null>(null);
  const hasSeededPosRef = useRef(false);

  const storyWords = about.story.trim().split(/\s+/);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    ensureGsapRegistered();

    const ctx = gsap.context(() => {
      // 1. Services floating preview card: GSAP quickTo (0% idle CPU when cursor is elsewhere!)
      if (previewRef.current) {
        gsap.set(previewRef.current, {
          xPercent: -50,
          yPercent: -50,
          autoAlpha: 0,
          scale: 0.9,
          rotate: 0,
        });
        quickXRef.current = gsap.quickTo(previewRef.current, "x", {
          duration: prefersReducedMotion ? 0.01 : 0.42,
          ease: "power3.out",
        });
        quickYRef.current = gsap.quickTo(previewRef.current, "y", {
          duration: prefersReducedMotion ? 0.01 : 0.42,
          ease: "power3.out",
        });
        quickRotRef.current = gsap.quickTo(previewRef.current, "rotate", {
          duration: prefersReducedMotion ? 0.01 : 0.36,
          ease: "power3.out",
        });
      }

      // 2. Services staggered row reveal on scroll
      if (!prefersReducedMotion && servicesSectionRef.current) {
        gsap.from(servicesSectionRef.current.querySelectorAll("[data-service-row]"), {
          y: 22,
          opacity: 0,
          duration: 0.62,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: servicesSectionRef.current,
            start: "top 80%",
            once: true,
          },
        });
      }

      // 3. About word-by-word scroll illumination via GSAP ScrollTrigger scrub (replaces always-on rAF!)
      const sec = aboutSectionRef.current;
      const words = wordRefs.current.filter((w): w is HTMLSpanElement => Boolean(w));
      if (sec && words.length > 0) {
        if (prefersReducedMotion) {
          gsap.set(words, { opacity: 1 });
          if (progressBarRef.current) gsap.set(progressBarRef.current, { scaleX: 1 });
        } else {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: sec,
              start: "top 68%",
              end: "bottom 72%",
              scrub: 0.35,
            },
          });

          tl.fromTo(
            words,
            { opacity: 0.16 },
            {
              opacity: 1,
              duration: 0.42,
              stagger: 0.055,
              ease: "power1.out",
            },
            0,
          );

          if (progressBarRef.current) {
            tl.fromTo(
              progressBarRef.current,
              { scaleX: 0 },
              { scaleX: 1, duration: tl.duration(), ease: "none" },
              0,
            );
          }
        }
      }
    });

    return () => {
      quickXRef.current = null;
      quickYRef.current = null;
      quickRotRef.current = null;
      ctx.revert();
    };
  }, [storyWords.length]);

  const movePreview = (clientX: number, clientY: number, snap = false) => {
    const padX = 210;
    const padY = 140;
    const clampedX = Math.max(padX, Math.min(window.innerWidth - padX, clientX + 36));
    const clampedY = Math.max(padY, Math.min(window.innerHeight - padY, clientY - 12));

    if (snap || !hasSeededPosRef.current) {
      hasSeededPosRef.current = true;
      lastCursorXRef.current = clampedX;
      if (previewRef.current) {
        gsap.set(previewRef.current, { x: clampedX, y: clampedY, rotate: 0 });
      }
      return;
    }

    const dx = lastCursorXRef.current !== null ? clampedX - lastCursorXRef.current : 0;
    lastCursorXRef.current = clampedX;
    const tiltDeg = Math.max(-5.5, Math.min(5.5, dx * 0.22));

    quickXRef.current?.(clampedX);
    quickYRef.current?.(clampedY);
    quickRotRef.current?.(tiltDeg);
  };

  const showPreview = (clientX: number, clientY: number) => {
    movePreview(clientX, clientY, !hasSeededPosRef.current);
    if (previewRef.current) {
      gsap.to(previewRef.current, {
        autoAlpha: 1,
        scale: 1,
        duration: 0.24,
        ease: "power3.out",
        overwrite: "auto",
      });
    }
  };

  const hidePreview = () => {
    lastCursorXRef.current = null;
    if (previewRef.current) {
      gsap.to(previewRef.current, {
        autoAlpha: 0,
        scale: 0.9,
        rotate: 0,
        duration: 0.2,
        ease: "power2.in",
        overwrite: "auto",
      });
    }
  };

  const enquireService = (svc: ServiceItemContent) => {
    const matchedCat =
      categories.find((c) => c.slug === svc.categorySlug) ?? categories[0];
    window.dispatchEvent(
      new CustomEvent("ecoglass:prefill-enquiry", {
        detail: { categoryId: matchedCat?.id, productName: svc.title },
      }),
    );
    smoothScrollToId("enquiry", 82);
  };

  const activeService =
    hoveredIdx !== null ? serviceItems[hoveredIdx] ?? serviceItems[0] : serviceItems[0];

  return (
    <>
      {/* SERVICES SECTION — Editorial Hover-Reveal List with GSAP quickTo Preview Card */}
      <section
        ref={servicesSectionRef}
        id="services"
        className="relative py-20 sm:py-24"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        {/* Floating Cursor-Tracking Preview Card (Desktop hover only) */}
        <div
          ref={previewRef}
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-50 hidden h-[230px] w-[350px] overflow-hidden rounded-2xl md:block"
          style={{
            opacity: 0,
            visibility: "hidden",
            border: "1px solid rgba(243, 239, 230, 0.28)",
            backgroundColor: "#0a1d1c",
            boxShadow:
              "0 28px 65px rgba(2, 10, 12, 0.72), 0 8px 24px rgba(2, 10, 12, 0.45), inset 0 1px 1px rgba(243, 239, 230, 0.35)",
            willChange: "transform, opacity",
          }}
        >
          {serviceItems.map((svc, idx) => {
            const isCurrent = hoveredIdx === idx;
            return (
              <div
                key={svc.index}
                className="absolute inset-0 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{
                  opacity: isCurrent ? 1 : 0,
                  transform: isCurrent ? "scale(1)" : "scale(1.06)",
                }}
              >
                <img
                  src={svc.image}
                  alt={svc.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(6, 25, 27, 0.90) 0%, rgba(6, 25, 27, 0.25) 48%, rgba(6, 25, 27, 0.08) 100%)",
                  }}
                />
              </div>
            );
          })}

          {/* Crisp Caption & Index Overlay inside Floating Preview */}
          <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-4">
            <div className="min-w-0">
              <p
                className="text-[10px] font-semibold uppercase tracking-[0.22em]"
                style={{ color: "var(--accent-aquatic-sage)" }}
              >
                {activeService.tag}
              </p>
              <p
                className="mt-1 line-clamp-2 text-xs leading-snug"
                style={{ color: "var(--text-natural-ivory)" }}
              >
                {activeService.description}
              </p>
            </div>
            <span
              className="font-display shrink-0 text-3xl font-semibold leading-none opacity-45"
              style={{ color: "var(--accent-driftwood)" }}
            >
              {activeService.index}
            </span>
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p
            data-service-row
            className="font-display text-lg italic tracking-wide sm:text-xl"
            style={{ color: "var(--accent-aquatic-sage)" }}
          >
            Selected Services
          </p>

          {/* Horizontal Divider Services List */}
          <div
            className="mt-8"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
            onMouseMove={(e) => movePreview(e.clientX, e.clientY)}
            onMouseLeave={() => {
              hidePreview();
              setHoveredIdx(null);
            }}
          >
            {serviceItems.map((svc, idx) => {
              const isHovered = hoveredIdx === idx;
              const isDimmed = hoveredIdx !== null && hoveredIdx !== idx;
              const isMobileExpanded = mobileOpenIdx === idx;

              return (
                <div
                  key={svc.index}
                  data-service-row
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  onMouseEnter={(e) => {
                    showPreview(e.clientX, e.clientY);
                    setHoveredIdx(idx);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (window.innerWidth < 768) {
                        setMobileOpenIdx(isMobileExpanded ? null : idx);
                      } else {
                        enquireService(svc);
                      }
                    }}
                    className="group flex w-full items-center justify-between gap-4 py-7 text-left transition-colors sm:py-9"
                  >
                    <div className="flex min-w-0 items-baseline gap-6 sm:gap-12">
                      {/* Left 2-digit index */}
                      <span
                        className="shrink-0 text-xs font-semibold tabular-nums tracking-[0.2em] transition-colors duration-300 sm:text-sm"
                        style={{
                          color: isHovered
                            ? "var(--accent-driftwood)"
                            : isDimmed
                              ? "rgba(166, 184, 179, 0.25)"
                              : "var(--text-mist-grey)",
                        }}
                      >
                        {svc.index}
                      </span>

                      {/* Monumental Display Service Name */}
                      <h3
                        className="font-display truncate text-3xl font-semibold tracking-tight transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:text-5xl lg:text-6xl"
                        style={{
                          color: "var(--text-natural-ivory)",
                          opacity: isHovered ? 1 : isDimmed ? 0.22 : 0.86,
                          transform: isHovered ? "translate3d(12px, 0, 0)" : "translate3d(0, 0, 0)",
                        }}
                      >
                        {svc.title}
                      </h3>
                    </div>

                    {/* Right Tag Label + Subtle Arrow */}
                    <div
                      className="flex shrink-0 items-center gap-2.5 text-right transition-[opacity,color] duration-300"
                      style={{
                        opacity: isHovered ? 1 : isDimmed ? 0.22 : 0.72,
                        color: isHovered ? "var(--text-natural-ivory)" : "var(--text-mist-grey)",
                      }}
                    >
                      <span className="hidden text-xs font-medium tracking-wide sm:inline sm:text-sm">
                        {svc.tag}
                      </span>
                      <ArrowUpRight
                        className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        style={{ color: isHovered ? "var(--accent-aquatic-sage)" : "currentColor" }}
                      />
                    </div>
                  </button>

                  {/* Touch / Mobile Inline Expandable Preview with Framer Motion AnimatePresence */}
                  <AnimatePresence initial={false}>
                    {isMobileExpanded ? (
                      <m.div
                        key={`mobile-svc-${svc.index}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden md:hidden"
                      >
                        <div className="pb-6">
                          <div className="overflow-hidden rounded-2xl" style={{ border: "1px solid var(--border-subtle)" }}>
                            <img
                              src={svc.image}
                              alt={svc.title}
                              loading="lazy"
                              decoding="async"
                              className="h-52 w-full object-cover"
                            />
                            <div className="p-4" style={{ backgroundColor: "var(--bg-deep-moss)" }}>
                              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent-aquatic-sage)" }}>
                                {svc.tag}
                              </p>
                              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-mist-grey)" }}>
                                {svc.description}
                              </p>
                              <m.button
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                onClick={() => enquireService(svc)}
                                className="liquid-glass-cta mt-3.5 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                              >
                                <span>Enquire About {svc.title}</span>
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </m.button>
                            </div>
                          </div>
                        </div>
                      </m.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          <div
            className="mt-8 flex items-center justify-between text-[11px] uppercase tracking-[0.24em]"
            style={{ color: "rgba(166, 184, 179, 0.52)" }}
          >
            <span>ECOGLASS GARDEN — SERVICES — HOWRAH &amp; KOLKATA</span>
            <span className="hidden sm:inline">Hover to preview · Click to enquire</span>
          </div>
        </div>
      </section>

      {/* ABOUT SECTION — GSAP ScrollTrigger Scrubbed Word-by-Word Reveal Manifesto */}
      <section
        id="about"
        ref={aboutSectionRef}
        className="relative min-h-[165vh]"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="sticky top-0 flex min-h-screen items-center py-20">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
            <p
              className="mb-6 text-xs font-semibold uppercase tracking-[0.26em]"
              style={{ color: "var(--accent-aquatic-sage)" }}
            >
              About EcoGlass Garden
            </p>

            {/* Monumental Word-by-Word Scroll-Illuminated Statement */}
            <h2
              className="text-2xl font-semibold leading-[1.25] tracking-[-0.025em] sm:text-4xl lg:text-[40px] xl:text-[44px]"
              style={{ color: "var(--text-natural-ivory)" }}
            >
              {storyWords.map((word, idx) => (
                <span
                  key={`${word}-${idx}`}
                  ref={(el) => {
                    wordRefs.current[idx] = el;
                  }}
                  style={{
                    opacity: 0.16,
                    willChange: "opacity",
                  }}
                >
                  {word}
                  {idx < storyWords.length - 1 ? " " : ""}
                </span>
              ))}
            </h2>

            {/* Whisper-quiet progress hairline & order-first micro-steps */}
            <div className="mt-14 space-y-6">
              <div
                className="h-px w-full overflow-hidden"
                style={{ backgroundColor: "rgba(126, 181, 160, 0.16)" }}
              >
                <div
                  ref={progressBarRef}
                  className="h-full w-full origin-left"
                  style={{
                    backgroundColor: "var(--accent-aquatic-sage)",
                    transform: "scaleX(0)",
                    willChange: "transform",
                  }}
                />
              </div>

              <div className="flex flex-col justify-between gap-4 text-xs sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2" style={{ color: "var(--text-mist-grey)" }}>
                  {WORKFLOW_STEPS.map((s) => (
                    <span key={s.step} className="inline-flex items-center gap-1.5">
                      <span
                        className="font-semibold tabular-nums tracking-wider"
                        style={{ color: "var(--accent-driftwood)" }}
                      >
                        {s.step}
                      </span>
                      <span>{s.label}</span>
                    </span>
                  ))}
                </div>

                <span
                  className="shrink-0 uppercase tracking-[0.2em]"
                  style={{ color: "var(--accent-aquatic-sage)" }}
                >
                  {businessInfo.serviceArea}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
