"use client";

import React, { useState } from "react";
import { MessageCircle, X } from "lucide-react";
import type { ContactContent, GalleryProject } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/validation";

interface AquariumGalleryProps {
  projects: GalleryProject[];
  contact: ContactContent;
}

export function AquariumGallery({ projects, contact }: AquariumGalleryProps) {
  const [selected, setSelected] = useState<GalleryProject | null>(null);
  const [imgIdx, setImgIdx] = useState(0);

  return (
    <section
      id="creations"
      className="py-16 sm:py-20"
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: "var(--accent-aquatic-sage)" }}
            >
              Authentic Aquarium Creations
            </p>
            <h2
              className="font-display mt-2 text-3xl font-semibold sm:text-4xl"
              style={{ color: "var(--text-natural-ivory)" }}
            >
              Genuine EcoGlass Garden Builds
            </h2>
          </div>
          <p className="max-w-md text-sm" style={{ color: "var(--text-mist-grey)" }}>
            Every setup shown here is a real EcoGlass Garden aquarium creation — never stock photography.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const cover = project.images[0];
            return (
              <article
                key={project.id}
                className="surface-card flex flex-col overflow-hidden rounded-2xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelected(project);
                    setImgIdx(0);
                  }}
                  className="relative aspect-[4/5] w-full overflow-hidden bg-black/25"
                >
                  {cover ? (
                    <img
                      src={cover.storage_path}
                      alt={cover.alt_text || project.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                  ) : null}
                  {project.images.length > 1 ? (
                    <span
                      className="absolute bottom-3 right-3 rounded-full px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor: "rgba(6, 25, 27, 0.85)",
                        color: "var(--text-natural-ivory)",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      {project.images.length} photos
                    </span>
                  ) : null}
                </button>
                <div className="flex flex-1 flex-col p-5">
                  <h3
                    className="font-display text-2xl font-semibold"
                    style={{ color: "var(--text-natural-ivory)" }}
                  >
                    {project.title}
                  </h3>
                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: "var(--text-mist-grey)" }}
                  >
                    {project.description}
                  </p>
                  <div className="mt-auto flex items-center gap-2 pt-5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(project);
                        setImgIdx(0);
                      }}
                      className="btn-secondary flex-1 rounded-lg px-3 py-2 text-xs font-medium"
                    >
                      Inspect Photos
                    </button>
                    <a
                      href={buildWhatsAppUrl(contact.whatsappNumber, {
                        customMessage: `Hello EcoGlass Garden, I loved your "${project.title}" creation and would like to discuss a similar custom aquarium.`,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Discuss Similar</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-modal-title"
        >
          <div className="surface-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute right-4 top-4 rounded-lg p-2"
              style={{
                backgroundColor: "var(--bg-forest-abyss)",
                color: "var(--text-natural-ivory)",
                border: "1px solid var(--border-subtle)",
              }}
              aria-label="Close gallery view"
            >
              <X className="h-4 w-4" />
            </button>

            <h3
              id="gallery-modal-title"
              className="font-display pr-10 text-3xl font-semibold"
              style={{ color: "var(--text-natural-ivory)" }}
            >
              {selected.title}
            </h3>
            <p className="mt-2 text-sm" style={{ color: "var(--text-mist-grey)" }}>
              {selected.description}
            </p>

            {selected.images[imgIdx] ? (
              <div className="mt-4 overflow-hidden rounded-xl bg-black/30">
                <img
                  src={selected.images[imgIdx].storage_path}
                  alt={selected.images[imgIdx].alt_text || selected.title}
                  className="mx-auto max-h-[55vh] w-auto object-contain"
                />
              </div>
            ) : null}

            {selected.images.length > 1 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {selected.images.map((im, i) => (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() => setImgIdx(i)}
                    className="h-16 w-16 overflow-hidden rounded-lg"
                    style={{
                      border:
                        i === imgIdx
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
        </div>
      ) : null}
    </section>
  );
}
