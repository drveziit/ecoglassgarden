"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Menu, MessageCircle, Phone, X } from "lucide-react";
import type { ContactContent } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/validation";

interface NavigationProps {
  contact: ContactContent;
  announcement?: string;
}

const NAV_LINKS = [
  { href: "#collections", id: "collections", label: "Collections" },
  { href: "#products", id: "products", label: "Showcase" },
  { href: "#services", id: "services", label: "Services" },
  { href: "#about", id: "about", label: "About" },
  { href: "#contact", id: "contact", label: "Contact" },
];

export function Navigation({ contact }: NavigationProps) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const whatsappHref = buildWhatsAppUrl(contact.whatsappNumber);

  // Zero-scroll-listener active section detection via IntersectionObserver
  useEffect(() => {
    const ids = ["top", ...NAV_LINKS.map((l) => l.id)];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const ratios = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let bestId: string | null = null;
        let bestRatio = 0;
        for (const [id, ratio] of ratios.entries()) {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        }
        if (bestRatio > 0.04) {
          setActiveId(bestId === "top" ? null : bestId);
        }
      },
      {
        rootMargin: "-20% 0px -45% 0px",
        threshold: [0, 0.1, 0.25, 0.5, 0.75],
      },
    );

    for (const el of elements) io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-7xl items-center justify-between gap-4"
      >
        {/* Part 1: Top-Left Liquid Glass Pill — Logo Only */}
        <m.a
          href="#top"
          aria-label={`${contact.businessName} — Home`}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          className="liquid-glass pointer-events-auto inline-flex items-center justify-center rounded-full px-4 py-2.5 focus:outline-none"
        >
          <img
            src="/images/logo.png"
            alt={`${contact.businessName} logo`}
            width={44}
            height={36}
            className="relative z-10 h-8 w-auto object-contain sm:h-9"
          />
        </m.a>

        {/* Part 2 (Desktop): Top-Right Liquid Glass Pill — Navigation & Action Buttons */}
        <div className="liquid-glass pointer-events-auto hidden items-center gap-1 rounded-full px-2.5 py-2 lg:flex">
          <div className="relative z-10 flex items-center gap-0.5">
            {NAV_LINKS.map((link) => {
              const isActive = activeId === link.id;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className="liquid-glass-btn relative rounded-full px-3.5 py-2 text-xs font-medium tracking-wide"
                >
                  {isActive ? (
                    <m.span
                      layoutId="nav-active-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="pointer-events-none absolute inset-0 rounded-full"
                      style={{
                        backgroundColor: "rgba(243, 239, 230, 0.14)",
                        border: "1px solid rgba(126, 181, 160, 0.28)",
                      }}
                    />
                  ) : null}
                  <span className="relative z-10">{link.label}</span>
                </a>
              );
            })}
          </div>

          <span
            aria-hidden="true"
            className="relative z-10 mx-1.5 h-5 w-px"
            style={{ backgroundColor: "rgba(243, 239, 230, 0.2)" }}
          />

          <div className="relative z-10 flex items-center gap-1.5">
            <m.a
              href={`tel:${contact.phoneDisplay.replace(/[^\d+]/g, "")}`}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="liquid-glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium"
              style={{ border: "1px solid rgba(243, 239, 230, 0.18)" }}
            >
              <Phone className="h-3.5 w-3.5" style={{ color: "var(--accent-aquatic-sage)" }} />
              <span>Call</span>
            </m.a>
            <m.a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="liquid-glass-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp Enquiry</span>
            </m.a>
          </div>
        </div>

        {/* Part 2 (Mobile / Tablet): Compact Liquid Glass Actions + Menu Trigger */}
        <div className="liquid-glass pointer-events-auto flex items-center gap-1.5 rounded-full px-2 py-1.5 lg:hidden">
          <m.a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            whileTap={{ scale: 0.96 }}
            className="liquid-glass-cta relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </m.a>
          <m.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setOpen((v) => !v)}
            className="liquid-glass-btn relative z-10 inline-flex items-center justify-center rounded-full p-2"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </m.button>
        </div>
      </nav>

      {/* Mobile Liquid Glass Floating Menu with spring AnimatePresence */}
      <AnimatePresence>
        {open ? (
          <m.div
            key="mobile-menu"
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="liquid-glass pointer-events-auto mx-auto mt-3 max-w-7xl rounded-3xl p-4 lg:hidden"
          >
            <div className="relative z-10 flex flex-col gap-1">
              {NAV_LINKS.map((link, idx) => (
                <m.a
                  key={link.href}
                  href={link.href}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.03, duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setOpen(false)}
                  className="liquid-glass-btn rounded-xl px-4 py-2.5 text-sm font-medium"
                >
                  {link.label}
                </m.a>
              ))}
              <div
                className="mt-2 flex gap-2 pt-3"
                style={{ borderTop: "1px solid rgba(243, 239, 230, 0.16)" }}
              >
                <a
                  href={`tel:${contact.phoneDisplay.replace(/[^\d+]/g, "")}`}
                  className="liquid-glass-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-medium"
                  style={{ border: "1px solid rgba(243, 239, 230, 0.22)" }}
                >
                  <Phone className="h-4 w-4" style={{ color: "var(--accent-aquatic-sage)" }} />
                  <span>Call</span>
                </a>
                <a
                  href="#enquiry"
                  onClick={() => setOpen(false)}
                  className="liquid-glass-cta flex-1 rounded-full px-3 py-2.5 text-center text-sm font-semibold"
                >
                  Enquiry Form
                </a>
              </div>
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
