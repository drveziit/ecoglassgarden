"use client";

import React, { useEffect, useRef } from "react";
import { domMax, LazyMotion, MotionConfig } from "framer-motion";
import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let gsapRegistered = false;

export function ensureGsapRegistered() {
  if (typeof window === "undefined" || gsapRegistered) return;
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
  gsap.ticker.lagSmoothing(500, 33);
  ScrollTrigger.config({ ignoreMobileResize: true });
  gsapRegistered = true;
}

/**
 * Buttery GSAP-driven smooth scroll to any section ID.
 * Immediately cancels on manual wheel/touch (autoKill: true) and honors prefers-reduced-motion.
 */
export function smoothScrollToId(id: string, offsetY = 82) {
  if (typeof window === "undefined") return;
  const cleanId = id.replace(/^#/, "");
  const target = cleanId === "top" ? 0 : document.getElementById(cleanId);
  if (cleanId !== "top" && !target) return;

  const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) {
    if (cleanId === "top") {
      window.scrollTo({ top: 0, behavior: "auto" });
    } else if (target instanceof HTMLElement) {
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offsetY);
      window.scrollTo({ top, behavior: "auto" });
    }
    return;
  }

  ensureGsapRegistered();
  gsap.killTweensOf(window);
  gsap.to(window, {
    scrollTo:
      cleanId === "top"
        ? { y: 0, autoKill: true }
        : { y: target as HTMLElement, offsetY, autoKill: true },
    duration: 0.82,
    ease: "power3.inOut",
    overwrite: "auto",
  });
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const progressRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    ensureGsapRegistered();

    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    // Delegated smooth GSAP anchor navigation for all in-page links (#collections, #contact, etc.)
    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.length < 2) return;
      const cleanId = href.slice(1);
      if (cleanId !== "top" && !document.getElementById(cleanId)) return;

      e.preventDefault();
      if (window.location.hash !== href) {
        window.history.pushState(null, "", href);
      }
      smoothScrollToId(cleanId, cleanId === "about" ? 0 : 76);
    };

    document.addEventListener("click", onDocumentClick);

    // Whisper-thin top scroll progress hairline driven purely on GPU via GSAP ScrollTrigger
    let ctx: gsap.Context | null = null;
    if (!prefersReduced && progressRef.current) {
      ctx = gsap.context(() => {
        gsap.fromTo(
          progressRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: document.documentElement,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.25,
              invalidateOnRefresh: true,
            },
          },
        );
      });
    }

    // Refresh ScrollTrigger once web fonts settle so sticky/scrub offsets are exact
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);
    document.fonts?.ready?.then(() => ScrollTrigger.refresh()).catch(() => {});

    return () => {
      document.removeEventListener("click", onDocumentClick);
      window.removeEventListener("load", onLoad);
      ctx?.revert();
    };
  }, []);

  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.85 }}
    >
      <LazyMotion features={domMax} strict>
        <div
          ref={progressRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left"
          style={{
            backgroundColor: "var(--accent-aquatic-sage)",
            opacity: 0.72,
            transform: "scaleX(0)",
            willChange: "transform",
          }}
        />
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}
