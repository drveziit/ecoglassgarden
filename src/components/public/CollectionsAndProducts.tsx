"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import gsap from "gsap";
import { Check, MessageCircle, Send, X } from "lucide-react";
import { ensureGsapRegistered, smoothScrollToId } from "@/components/motion/MotionProvider";
import { CollectionImageWheel3D } from "@/components/public/CollectionImageWheel3D";
import {
  SpiralFluxShowcase,
  type SpiralPhotoSlide,
} from "@/components/public/SpiralFluxShowcase";
import type { Category, ContactContent, Product, ShowcaseContent } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/validation";

interface CollectionsAndProductsProps {
  categories: Category[];
  products: Product[];
  contact: ContactContent;
  showcase?: ShowcaseContent;
}

const CURATED_SPIRAL_VARIATIONS: Array<{
  imageUrl: string;
  label: string;
  matchSlug: string;
}> = [
  {
    imageUrl: "/images/showcase/studio-trio.jpg",
    label: "EcoGlass Garden Studio Trio",
    matchSlug: "custom-aquariums",
  },
  {
    imageUrl: "/images/showcase/rectangular-interior.jpg",
    label: "Rimless Planted Community Tank — Evening Gallery",
    matchSlug: "custom-aquariums",
  },
  {
    imageUrl: "/images/showcase/cylindrical-desk.jpg",
    label: "Cylindrical Driftwood Nano — Desk Sanctuary",
    matchSlug: "planted-aquariums",
  },
  {
    imageUrl: "/images/showcase/paludarium-interior.jpg",
    label: "Open-Top Fern & Stone Paludarium — Living Space",
    matchSlug: "aquascaping",
  },
  {
    imageUrl: "/images/showcase/rectangular-macro.jpg",
    label: "Betta & Schooling Danios — Underwater Detail",
    matchSlug: "ornamental-fish",
  },
  {
    imageUrl: "/images/showcase/cylindrical-macro.jpg",
    label: "Submerged Anubias & Rasboras — Macro Study",
    matchSlug: "planted-aquariums",
  },
  {
    imageUrl: "/images/showcase/paludarium-macro.jpg",
    label: "Layered Slate & Emergent Ferns — Botanical Detail",
    matchSlug: "aquascaping",
  },
  {
    imageUrl: "/images/gallery/rectangular-planted-real.jpg",
    label: "Rectangular Planted Aquarium — Studio Capture",
    matchSlug: "custom-aquariums",
  },
  {
    imageUrl: "/images/gallery/cylindrical-nano-real.jpg",
    label: "Cylindrical Nano Ecosystem — Studio Capture",
    matchSlug: "planted-aquariums",
  },
  {
    imageUrl: "/images/gallery/paludarium-bowl-real.jpg",
    label: "Paludarium Bowl & Driftwood Lamp — Studio Capture",
    matchSlug: "aquascaping",
  },
];

export function CollectionsAndProducts({
  categories,
  products,
  contact,
  showcase,
}: CollectionsAndProductsProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>("all");
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  const collectionsSectionRef = useRef<HTMLElement | null>(null);
  const productsSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    ensureGsapRegistered();

    const ctx = gsap.context(() => {
      if (collectionsSectionRef.current) {
        gsap.from(collectionsSectionRef.current.querySelectorAll("[data-reveal]"), {
          y: 26,
          opacity: 0,
          duration: 0.68,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: collectionsSectionRef.current,
            start: "top 82%",
            once: true,
          },
        });
      }
      if (productsSectionRef.current) {
        gsap.from(productsSectionRef.current.querySelectorAll("[data-reveal]"), {
          y: 26,
          opacity: 0,
          duration: 0.68,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: productsSectionRef.current,
            start: "top 82%",
            once: true,
          },
        });
      }
    });

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!activeProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveProduct(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeProduct]);

  const spiralSlides: SpiralPhotoSlide[] = useMemo(() => {
    const findMatchingProduct = (slug: string): Product | undefined =>
      products.find((p) => p.category_slug === slug) ?? products[0];

    // Put newly admin-uploaded product photos first, then curated showcase variations
    const customSlides: SpiralPhotoSlide[] = [];
    const seenUrls = new Set<string>();
    for (const p of products) {
      for (const im of p.images) {
        if (
          im.storage_path &&
          !seenUrls.has(im.storage_path) &&
          !im.storage_path.startsWith("/images/gallery/")
        ) {
          seenUrls.add(im.storage_path);
          customSlides.push({
            imageUrl: im.storage_path,
            label: p.name,
            product: p,
          });
        }
      }
    }

    const curatedSlides: SpiralPhotoSlide[] = CURATED_SPIRAL_VARIATIONS.filter(
      (v) => !seenUrls.has(v.imageUrl),
    ).map((v) => ({
      imageUrl: v.imageUrl,
      label: v.label,
      product: findMatchingProduct(v.matchSlug),
    }));

    const baseSlides: SpiralPhotoSlide[] = [...customSlides, ...curatedSlides];

    if (selectedSlug === "all") return baseSlides;
    const filtered = baseSlides.filter(
      (s) => s.product?.category_slug === selectedSlug,
    );
    return filtered.length > 0 ? filtered : baseSlides;
  }, [products, selectedSlug]);

  const jumpToEnquiryWithCategory = (categoryId: string, productName?: string) => {
    setActiveProduct(null);
    window.dispatchEvent(
      new CustomEvent("ecoglass:prefill-enquiry", {
        detail: { categoryId, productName },
      }),
    );
    smoothScrollToId("enquiry", 82);
  };

  const exploreCategoryInShowcase = (slug: string) => {
    setSelectedSlug((prev) => (prev === slug ? "all" : slug));
    smoothScrollToId("products", 76);
  };

  const activeSlide = spiralSlides[activeSlideIdx % Math.max(1, spiralSlides.length)];

  return (
    <>
      {/* COLLECTIONS SECTION — Image Wheel 3D (PRD §2.1 & §5.2) */}
      <section
        ref={collectionsSectionRef}
        id="collections"
        className="relative overflow-hidden py-20 sm:py-24"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute left-1/2 top-1/2 h-[540px] w-[980px] -translate-x-1/2 -translate-y-1/2"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(27, 102, 99, 0.24) 0%, rgba(126, 181, 160, 0.08) 38%, rgba(6, 25, 27, 0) 70%)",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div data-reveal>
              <p
                className="text-xs font-semibold uppercase tracking-[0.24em]"
                style={{ color: "var(--accent-aquatic-sage)" }}
              >
                Collections
              </p>
              <h2
                className="font-display mt-2 text-3xl font-semibold sm:text-4xl lg:text-5xl"
                style={{ color: "var(--text-natural-ivory)" }}
              >
                Explore Our Aquatic Offerings
              </h2>
            </div>
            <p data-reveal className="max-w-sm text-xs leading-relaxed sm:text-right sm:text-sm" style={{ color: "var(--text-mist-grey)" }}>
              Drag or click any card on the 3D wheel to inspect all {categories.length} EcoGlass Garden collections.
            </p>
          </div>

          <div data-reveal className="mt-6">
            <CollectionImageWheel3D
              categories={categories}
              products={products}
              contact={contact}
              selectedSlug={selectedSlug}
              onExploreCategory={exploreCategoryInShowcase}
            />
          </div>
        </div>
      </section>

      {/* PRODUCT SHOWCASE SECTION — Expanded Top-to-Bottom Title & Bio (Left) + Borderless Spiral Flux (Right) */}
      <section
        ref={productsSectionRef}
        id="products"
        className="relative overflow-hidden py-12 sm:py-16 lg:py-20"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-8">
            {/* LEFT SIDE: Expanded Monumental Title & Full-Height Studio Bio (NO explain box!) */}
            <div className="flex flex-col justify-between py-4 lg:col-span-5 lg:min-h-[44rem] lg:py-10">
              {/* Top: Eyebrow & Large Editorial Heading */}
              <div data-reveal>
                <p
                  className="text-xs font-semibold uppercase tracking-[0.26em]"
                  style={{ color: "var(--accent-aquatic-sage)" }}
                >
                  {showcase?.eyebrow || "Product Showcase · Howrah & Kolkata"}
                </p>
                <h2
                  className="font-display mt-4 whitespace-pre-line text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-[68px]"
                  style={{ color: "var(--text-natural-ivory)" }}
                >
                  {showcase?.heading || "Crafted Living\nWorks in Glass"}
                </h2>
              </div>

              {/* Middle: Expanded Studio Bio Spanning the Column */}
              <div data-reveal className="my-10 space-y-6 lg:my-0">
                <p
                  className="text-base leading-[1.82] sm:text-lg"
                  style={{ color: "var(--text-natural-ivory)", opacity: 0.9 }}
                >
                  {showcase?.leadParagraph ||
                    "Every bespoke aquarium, sculpted driftwood centerpiece, and open-top fern paludarium at EcoGlass Garden is composed by hand as a living piece of interior architecture — never pulled off a mass-retail shelf."}
                </p>
                <p
                  className="text-sm leading-[1.85] sm:text-base"
                  style={{ color: "var(--text-mist-grey)" }}
                >
                  {showcase?.bodyParagraph ||
                    "From intimate cylindrical desktop nano ecosystems and mossy stone paludarium bowls to custom rimless planted community tanks teeming with ornamental fish, each creation is tailored to your room's light, proportions, and calm daily rhythm. Drag or click any work on the spiral to explore details — availability, sizing, and quotations are shared personally on WhatsApp or phone."}
                </p>
              </div>

              {/* Bottom: Clean Inline Action Bar + Active Piece Micro-Caption (No Card Box) */}
              <div
                data-reveal
                className="space-y-5 pt-6"
                style={{ borderTop: "1px solid var(--border-driftwood)" }}
              >
                {activeSlide ? (
                  <div className="flex items-baseline justify-between gap-4 text-xs">
                    <span
                      className="font-medium tabular-nums tracking-[0.2em]"
                      style={{ color: "var(--accent-driftwood)" }}
                    >
                      {String((activeSlideIdx % spiralSlides.length) + 1).padStart(2, "0")} /{" "}
                      {String(spiralSlides.length).padStart(2, "0")}
                    </span>
                    <AnimatePresence mode="wait" initial={false}>
                      <m.span
                        key={activeSlide.label}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="truncate text-right font-medium"
                        style={{ color: "var(--accent-aquatic-sage)" }}
                      >
                        {activeSlide.label}
                      </m.span>
                    </AnimatePresence>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                  <m.a
                    href={buildWhatsAppUrl(contact.whatsappNumber, {
                      productName: activeSlide?.product?.name || activeSlide?.label,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 420, damping: 26 }}
                    className="liquid-glass-cta inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-semibold tracking-wide"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Enquire on WhatsApp</span>
                  </m.a>
                  <m.a
                    href="#enquiry"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 420, damping: 26 }}
                    className="btn-secondary inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-medium"
                  >
                    <span>Custom Enquiry</span>
                  </m.a>
                  {selectedSlug !== "all" ? (
                    <button
                      type="button"
                      onClick={() => setSelectedSlug("all")}
                      className="text-xs underline underline-offset-4"
                      style={{ color: "var(--accent-aquatic-sage)" }}
                    >
                      Show all ({CURATED_SPIRAL_VARIATIONS.length})
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* RIGHT SIDE: Borderless Tight 3D Curved Cylindrical Helix with Top & Bottom Forest Abyss Blending */}
            <div className="lg:col-span-7">
              <SpiralFluxShowcase
                slides={spiralSlides}
                onActiveSlideChange={setActiveSlideIdx}
                onSelectSlide={(slide) => {
                  if (slide.product) {
                    setActiveProduct(slide.product);
                    setActiveImageIdx(0);
                  }
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCT DETAIL MODAL (opens when clicking the front centered spiral work) */}
      <AnimatePresence>
        {activeProduct ? (
          <m.div
            key="product-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setActiveProduct(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
          >
            <m.div
              key="product-modal-panel"
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="surface-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6"
            >
              <m.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setActiveProduct(null)}
                className="absolute right-4 top-4 rounded-lg p-2"
                style={{
                  backgroundColor: "var(--bg-forest-abyss)",
                  color: "var(--text-natural-ivory)",
                  border: "1px solid var(--border-subtle)",
                }}
                aria-label="Close product details"
              >
                <X className="h-4 w-4" />
              </m.button>

            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <div className="aspect-[4/3] overflow-hidden rounded-xl bg-black/30">
                  {activeProduct.images[activeImageIdx] ? (
                    <img
                      src={activeProduct.images[activeImageIdx].storage_path}
                      alt={activeProduct.images[activeImageIdx].alt_text || activeProduct.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs" style={{ color: "var(--text-mist-grey)" }}>
                      Image shared on consultation
                    </div>
                  )}
                </div>
                {activeProduct.images.length > 1 ? (
                  <div className="mt-3 flex gap-2 overflow-x-auto">
                    {activeProduct.images.map((im, i) => (
                      <button
                        key={im.id}
                        type="button"
                        onClick={() => setActiveImageIdx(i)}
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-lg"
                        style={{
                          border:
                            i === activeImageIdx
                              ? "2px solid var(--accent-aquatic-sage)"
                              : "1px solid var(--border-subtle)",
                        }}
                      >
                        <img src={im.storage_path} alt={im.alt_text} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-col">
                <span
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--accent-aquatic-sage)" }}
                >
                  {activeProduct.category_name}
                </span>
                <h3
                  id="product-modal-title"
                  className="font-display mt-1 text-3xl font-semibold"
                  style={{ color: "var(--text-natural-ivory)" }}
                >
                  {activeProduct.name}
                </h3>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-mist-grey)" }}>
                  {activeProduct.description}
                </p>

                {activeProduct.highlights.length > 0 ? (
                  <div className="mt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-natural-ivory)" }}>
                      Highlights
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                      {activeProduct.highlights.map((h, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--accent-aquatic-sage)" }} />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {Object.keys(activeProduct.specifications).length > 0 ? (
                  <div className="mt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-natural-ivory)" }}>
                      Specifications
                    </h4>
                    <dl
                      className="mt-2 divide-y text-xs"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      {Object.entries(activeProduct.specifications).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-4 py-1.5">
                          <dt style={{ color: "var(--text-mist-grey)" }}>{k}</dt>
                          <dd className="text-right font-medium" style={{ color: "var(--text-natural-ivory)" }}>
                            {v}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : null}

                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <m.a
                    href={buildWhatsAppUrl(contact.whatsappNumber, { productName: activeProduct.name })}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="btn-primary inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp for Quotation</span>
                  </m.a>
                  <m.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => jumpToEnquiryWithCategory(activeProduct.category_id, activeProduct.name)}
                    className="btn-secondary inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Website Enquiry</span>
                  </m.button>
                </div>
              </div>
            </div>
            </m.div>
          </m.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
