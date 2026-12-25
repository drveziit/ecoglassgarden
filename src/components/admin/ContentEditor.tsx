"use client";

import React, { useState } from "react";
import { Check, Plus, Save, Trash2 } from "lucide-react";
import { ImageUploader } from "@/components/shared/ImageUploader";
import type { Category, ServiceItemContent, SiteContentMap } from "@/lib/types";

type EditorTabKey = "hero" | "showcase" | "services" | "about" | "contact";

const TABS: Array<{ key: EditorTabKey; label: string; summary: string }> = [
  {
    key: "hero",
    label: "Hero",
    summary: "Bottom-left studio eyebrow and bottom-right bio displayed over the live Koi Pond Hero.",
  },
  {
    key: "showcase",
    label: "Showcase Copy",
    summary: "Editorial title and studio bio displayed beside the homepage 3D Spiral Flux.",
  },
  {
    key: "services",
    label: "Services",
    summary: "Editorial hover-reveal service rows, descriptions, linked categories, and cursor preview photographs.",
  },
  {
    key: "about",
    label: "About Manifesto",
    summary: "Sticky scroll-scrubbed word-by-word brand manifesto and Howrah & Kolkata service area.",
  },
  {
    key: "contact",
    label: "Contact & Studio",
    summary: "Studio WhatsApp, phone, hours, consultation desk photograph, and enquiry privacy notice.",
  },
];

export function ContentEditor({
  initialContent,
  categories,
}: {
  initialContent: SiteContentMap;
  categories: Category[];
}) {
  const [content, setContent] = useState<SiteContentMap>(initialContent);
  const [activeTab, setActiveTab] = useState<EditorTabKey>("hero");
  const [saving, setSaving] = useState(false);
  const [savedTab, setSavedTab] = useState<EditorTabKey | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const updateField = <K extends keyof SiteContentMap>(
    section: K,
    field: keyof SiteContentMap[K],
    value: string,
  ) => {
    setContent((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
    setSavedTab(null);
  };

  const updateServiceItem = (
    idx: number,
    patch: Partial<ServiceItemContent>,
  ) => {
    setContent((prev) => {
      const nextItems = prev.services.items.map((item, i) =>
        i === idx ? { ...item, ...patch } : item,
      );
      return { ...prev, services: { items: nextItems } };
    });
    setSavedTab(null);
  };

  const addServiceItem = () => {
    setContent((prev) => {
      const nextIdx = String(prev.services.items.length + 1).padStart(2, "0");
      return {
        ...prev,
        services: {
          items: [
            ...prev.services.items,
            {
              index: nextIdx,
              title: "New Aquatic Service",
              tag: "Custom Consultation",
              description: "Describe how EcoGlass Garden crafts or curates this offering.",
              image: "/images/collections/aquascaping.jpg",
              categorySlug: categories[0]?.slug ?? "aquascaping",
            },
          ],
        },
      };
    });
    setSavedTab(null);
  };

  const removeServiceItem = (idx: number) => {
    setContent((prev) => {
      const filtered = prev.services.items
        .filter((_, i) => i !== idx)
        .map((item, i) => ({ ...item, index: String(i + 1).padStart(2, "0") }));
      return { ...prev, services: { items: filtered } };
    });
    setSavedTab(null);
  };

  const patchKey = async (key: keyof SiteContentMap, payload: unknown) => {
    const res = await fetch(`/api/admin/content/${key}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json?.error?.message || `Failed to save ${key}.`);
    }
    return json.data;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    setSavedTab(null);
    try {
      if (activeTab === "about") {
        const [aboutData, bizData] = await Promise.all([
          patchKey("about", content.about),
          patchKey("business_information", content.business_information),
        ]);
        setContent((prev) => ({
          ...prev,
          about: aboutData,
          business_information: bizData,
        }));
      } else if (activeTab === "contact") {
        const [contactData, bizData] = await Promise.all([
          patchKey("contact", content.contact),
          patchKey("business_information", content.business_information),
        ]);
        setContent((prev) => ({
          ...prev,
          contact: contactData,
          business_information: bizData,
        }));
      } else {
        const updated = await patchKey(activeTab, content[activeTab]);
        setContent((prev) => ({ ...prev, [activeTab]: updated }));
      }
      setSavedTab(activeTab);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to save content section.");
    } finally {
      setSaving(false);
    }
  };

  const activeMeta = TABS.find((t) => t.key === activeTab)!;
  const aboutWordCount = content.about.story.trim()
    ? content.about.story.trim().split(/\s+/).length
    : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Website Content Manager</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--text-mist-grey)" }}>
          Every tab maps directly to a live section on the EcoGlass Garden storefront. Changes publish immediately.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setErr(null);
              }}
              className="rounded-xl px-4 py-2 text-xs font-medium transition-colors"
              style={{
                backgroundColor: active ? "var(--accent-river-glass)" : "var(--bg-deep-moss)",
                color: "var(--text-natural-ivory)",
                border: `1px solid ${active ? "var(--accent-aquatic-sage)" : "var(--border-subtle)"}`,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {savedTab === activeTab ? (
        <div
          className="flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs"
          style={{
            backgroundColor: "rgba(27, 102, 99, 0.28)",
            border: "1px solid var(--accent-aquatic-sage)",
          }}
        >
          <Check className="h-4 w-4" style={{ color: "var(--accent-aquatic-sage)" }} />
          <span>Saved &ldquo;{activeMeta.label}&rdquo; — live public storefront updated.</span>
        </div>
      ) : null}

      {err ? (
        <div
          className="rounded-lg px-4 py-2.5 text-xs text-red-200"
          style={{
            backgroundColor: "rgba(185, 28, 28, 0.25)",
            border: "1px solid rgba(248, 113, 113, 0.45)",
          }}
        >
          {err}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="surface-card space-y-5 rounded-2xl p-6">
        <div>
          <h2 className="font-display text-2xl font-semibold">{activeMeta.label}</h2>
          <p className="mt-1 text-xs" style={{ color: "var(--text-mist-grey)" }}>
            {activeMeta.summary}
          </p>
        </div>

        {/* 1. HERO */}
        {activeTab === "hero" ? (
          <div className="space-y-4">
            <FieldInput
              label="Bottom-Left Eyebrow Label"
              value={content.hero.eyebrow}
              onChange={(v) => updateField("hero", "eyebrow", v)}
            />
            <FieldTextarea
              label="Bottom-Right Studio Bio (displayed over the live Koi Pond)"
              rows={3}
              value={content.hero.bio ?? ""}
              onChange={(v) => updateField("hero", "bio", v)}
            />
            <p className="text-[11px]" style={{ color: "var(--text-mist-grey)" }}>
              Note: The Kaushan Script brand title on the bottom-left uses your Business Name from the Contact &amp; Studio tab.
            </p>
          </div>
        ) : null}

        {/* 2. SHOWCASE COPY */}
        {activeTab === "showcase" ? (
          <div className="space-y-4">
            <FieldInput
              label="Section Eyebrow"
              value={content.showcase.eyebrow}
              onChange={(v) => updateField("showcase", "eyebrow", v)}
            />
            <FieldTextarea
              label="Monumental Heading (use a newline for a clean two-line split)"
              rows={2}
              value={content.showcase.heading}
              onChange={(v) => updateField("showcase", "heading", v)}
            />
            <FieldTextarea
              label="Lead Studio Statement"
              rows={3}
              value={content.showcase.leadParagraph}
              onChange={(v) => updateField("showcase", "leadParagraph", v)}
            />
            <FieldTextarea
              label="Supporting Description"
              rows={4}
              value={content.showcase.bodyParagraph}
              onChange={(v) => updateField("showcase", "bodyParagraph", v)}
            />
          </div>
        ) : null}

        {/* 3. SERVICES (Hover-Reveal Rows + Preview Photo Upload) */}
        {activeTab === "services" ? (
          <div className="space-y-4">
            {content.services.items.map((svc, idx) => (
              <div
                key={`${svc.index}-${idx}`}
                className="rounded-xl p-4"
                style={{
                  backgroundColor: "var(--bg-forest-abyss)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-xs font-semibold tabular-nums"
                    style={{ color: "var(--accent-aquatic-sage)" }}
                  >
                    Service {String(idx + 1).padStart(2, "0")}
                  </span>
                  {content.services.items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeServiceItem(idx)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  ) : null}
                </div>

                <div className="grid gap-4 md:grid-cols-12">
                  <div className="space-y-2 md:col-span-4">
                    <div
                      className="aspect-[16/10] w-full overflow-hidden rounded-lg"
                      style={{ border: "1px solid var(--border-subtle)" }}
                    >
                      <img
                        src={svc.image}
                        alt={svc.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <ImageUploader
                      folder="services"
                      label="Upload Hover Preview"
                      onUploaded={({ publicUrl }) => updateServiceItem(idx, { image: publicUrl })}
                    />
                  </div>

                  <div className="space-y-3 md:col-span-8">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FieldInput
                        label="Service Title"
                        value={svc.title}
                        onChange={(v) => updateServiceItem(idx, { title: v })}
                      />
                      <FieldInput
                        label="Right-Side Tag"
                        value={svc.tag}
                        onChange={(v) => updateServiceItem(idx, { tag: v })}
                      />
                    </div>
                    <FieldTextarea
                      label="Hover Card Description"
                      rows={2}
                      value={svc.description}
                      onChange={(v) => updateServiceItem(idx, { description: v })}
                    />
                    <div>
                      <label className="block text-xs font-medium">Pre-select Category on Click</label>
                      <select
                        value={svc.categorySlug}
                        onChange={(e) => updateServiceItem(idx, { categorySlug: e.target.value })}
                        className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm"
                        style={{
                          backgroundColor: "var(--bg-deep-moss)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.slug} className="bg-[#0e2624] text-[#f3efe6]">
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {content.services.items.length < 8 ? (
              <button
                type="button"
                onClick={addServiceItem}
                className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Service Row</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* 4. ABOUT MANIFESTO */}
        {activeTab === "about" ? (
          <div className="space-y-4">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label className="block text-xs font-medium">
                  Scroll-Illuminated Manifesto Paragraph
                </label>
                <span className="text-[11px] tabular-nums" style={{ color: "var(--accent-aquatic-sage)" }}>
                  {aboutWordCount} words
                </span>
              </div>
              <textarea
                rows={5}
                value={content.about.story}
                onChange={(e) => updateField("about", "story", e.target.value)}
                className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm leading-relaxed"
                style={{
                  backgroundColor: "var(--bg-forest-abyss)",
                  border: "1px solid var(--border-subtle)",
                }}
              />
              <p className="mt-1 text-[11px]" style={{ color: "var(--text-mist-grey)" }}>
                Each word illuminates smoothly as visitors scroll through the sticky About section (recommended: 35–60 words).
              </p>
            </div>
            <FieldInput
              label="Service Area Label (bottom-right of About section)"
              value={content.business_information.serviceArea}
              onChange={(v) => updateField("business_information", "serviceArea", v)}
            />
          </div>
        ) : null}

        {/* 5. CONTACT & STUDIO */}
        {activeTab === "contact" ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldInput
                label="Business Name (also appears on Hero & Footer)"
                value={content.contact.businessName}
                onChange={(v) => updateField("contact", "businessName", v)}
              />
              <FieldInput
                label="Service Area / Location"
                value={content.contact.location}
                onChange={(v) => updateField("contact", "location", v)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldInput
                label="WhatsApp Number (with country code, e.g. 919830085061)"
                value={content.contact.whatsappNumber}
                onChange={(v) => updateField("contact", "whatsappNumber", v)}
              />
              <FieldInput
                label="Display Telephone Number"
                value={content.contact.phoneDisplay}
                onChange={(v) => updateField("contact", "phoneDisplay", v)}
              />
            </div>
            <FieldInput
              label="Studio Hours"
              value={content.contact.hours}
              onChange={(v) => updateField("contact", "hours", v)}
            />
            <FieldTextarea
              label="Studio Enquiry Note"
              rows={2}
              value={content.contact.enquiryNote}
              onChange={(v) => updateField("contact", "enquiryNote", v)}
            />

            {/* Contact Desk 16:9 Studio Photograph */}
            <div
              className="space-y-3 rounded-xl p-4"
              style={{
                backgroundColor: "var(--bg-forest-abyss)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium">Contact Section Studio Photograph (16:9)</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-mist-grey)" }}>
                    Displayed above the WhatsApp &amp; Telephone ledger in the Contact section.
                  </p>
                </div>
                <ImageUploader
                  folder="studio"
                  label="Upload Studio Photo"
                  onUploaded={({ publicUrl }) => updateField("contact", "studioPhotoPath", publicUrl)}
                />
              </div>
              {content.contact.studioPhotoPath ? (
                <div className="aspect-[16/9] max-w-md overflow-hidden rounded-lg" style={{ border: "1px solid var(--border-subtle)" }}>
                  <img
                    src={content.contact.studioPhotoPath}
                    alt="Contact studio photograph preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}
              <FieldInput
                label="Studio Photo Caption"
                value={content.contact.studioPhotoCaption ?? ""}
                onChange={(v) => updateField("contact", "studioPhotoCaption", v)}
              />
            </div>

            <FieldTextarea
              label="Customer Enquiry Privacy Notice"
              rows={3}
              value={content.business_information.privacySummary}
              onChange={(v) => updateField("business_information", "privacySummary", v)}
            />
          </div>
        ) : null}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving changes..." : `Save ${activeMeta.label}`}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

function FieldInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm"
        style={{
          backgroundColor: "var(--bg-forest-abyss)",
          border: "1px solid var(--border-subtle)",
        }}
      />
    </div>
  );
}

function FieldTextarea({
  label,
  value,
  rows,
  onChange,
}: {
  label: string;
  value: string;
  rows: number;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium">{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm leading-relaxed"
        style={{
          backgroundColor: "var(--bg-forest-abyss)",
          border: "1px solid var(--border-subtle)",
        }}
      />
    </div>
  );
}
