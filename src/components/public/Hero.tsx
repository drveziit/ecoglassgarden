"use client";

import React, { useEffect, useRef } from "react";
import { m } from "framer-motion";
import gsap from "gsap";
import { ChevronDown } from "lucide-react";
import { KoiPondHeroLive } from "@/components/koi/KoiPondHeroLive";
import { ensureGsapRegistered } from "@/components/motion/MotionProvider";
import type { HeroContent } from "@/lib/types";

interface HeroProps {
  hero: HeroContent;
  businessName: string;
}

const HERO_BIO =
  "Living aquatic ecosystems crafted in glass. Ornamental fish, bespoke planted aquariums, natural driftwood, and aquascaping — personally curated in Howrah & Kolkata.";

/**
 * Pure full-bleed animated Japanese koi pond hero (100vh).
 * Center remains completely clear for the golden koi; brand title sits bottom-left
 * in Kaushan Script and studio bio sits bottom-right.
 */
export function Hero({ hero, businessName }: HeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const cueIconRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    ensureGsapRegistered();

    const ctx = gsap.context(() => {
      // Staggered motion-directed entrance (eyebrow -> script title -> bio -> scroll cue)
      gsap.from("[data-hero-reveal]", {
        y: 22,
        opacity: 0,
        duration: 0.72,
        stagger: 0.09,
        ease: "power3.out",
        clearProps: "transform",
      });

      // Gentle weighted scroll cue bob (replaces linear CSS bounce)
      if (cueIconRef.current) {
        gsap.to(cueIconRef.current, {
          y: 5,
          duration: 1.5,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });
      }

      // Subtle GPU parallax exit on the hero editorial bar as you glide into Collections
      if (barRef.current) {
        gsap.to(barRef.current, {
          y: -44,
          opacity: 0.14,
          ease: "none",
          scrollTrigger: {
            trigger: sec,
            start: "top top",
            end: "bottom top",
            scrub: 0.35,
          },
        });
      }
    }, sec);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="top"
      className="relative h-screen min-h-[600px] w-full overflow-hidden"
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
      aria-label={`${businessName} — Live Koi Pond Hero`}
    >
      <KoiPondHeroLive platesBasePath="/plates" interactiveRipples={true} />

      {/* Soft Forest Abyss bottom feather for effortless readability without darkening the central koi */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-52 sm:h-48"
        style={{
          background:
            "linear-gradient(to bottom, rgba(6, 25, 27, 0) 0%, rgba(6, 25, 27, 0.56) 58%, rgba(6, 25, 27, 0.92) 90%, #06191B 100%)",
        }}
      />

      {/* Bottom editorial bar: Left = Brand Title (Kaushan Script), Right = Short Bio */}
      <div
        ref={barRef}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 mx-auto max-w-7xl px-6 pb-8 will-change-transform sm:px-8 sm:pb-10 lg:px-10 lg:pb-11"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10">
          {/* Bottom-Left: EcoGlass Garden in Kaushan Script */}
          <div className="text-left">
            <p
              data-hero-reveal
              className="text-[10px] font-medium uppercase tracking-[0.26em] sm:text-[11px]"
              style={{
                color: "var(--accent-aquatic-sage)",
                textShadow: "0 2px 14px rgba(3, 18, 20, 0.9)",
              }}
            >
              {hero.eyebrow}
            </p>
            <h1
              data-hero-reveal
              className="font-script mt-1.5 text-4xl font-normal leading-[1.08] tracking-normal sm:text-5xl lg:text-6xl"
              style={{
                color: "var(--text-natural-ivory)",
                textShadow: "0 4px 26px rgba(2, 14, 16, 0.88)",
              }}
            >
              {businessName}
            </h1>
          </div>

          {/* Bottom-Right: Short Brand Bio */}
          <div data-hero-reveal className="max-w-md text-left md:text-right">
            <p
              className="text-xs leading-relaxed sm:text-sm"
              style={{
                color: "var(--text-natural-ivory)",
                opacity: 0.92,
                textShadow: "0 2px 16px rgba(2, 14, 16, 0.92)",
              }}
            >
              {hero.bio?.trim() || HERO_BIO}
            </p>
          </div>
        </div>
      </div>

      {/* Subtle bottom-center scroll indicator */}
      <m.a
        data-hero-reveal
        href="#collections"
        aria-label="Scroll down to Explore Collections"
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.92 }}
        className="absolute bottom-3 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-0.5 opacity-80 transition-opacity hover:opacity-100 md:flex"
      >
        <span ref={cueIconRef} className="inline-flex">
          <ChevronDown
            className="h-4 w-4"
            style={{ color: "var(--accent-aquatic-sage)" }}
          />
        </span>
      </m.a>
    </section>
  );
}
