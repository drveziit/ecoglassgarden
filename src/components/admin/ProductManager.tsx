"use client";

import React, { useState } from "react";
import { Edit2, Plus, Star, Trash2, X } from "lucide-react";
import { ImageUploader } from "@/components/shared/ImageUploader";
import type { Category, Product } from "@/lib/types";

interface ProductManagerProps {
  initialProducts: Product[];
  categories: Category[];
}

interface DraftImage {
  storage_path: string;
  preview_url: string;
  alt_text: string;
}

export function ProductManager({ initialProducts, categories }: ProductManagerProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [highlightsText, setHighlightsText] = useState("");
  const [specsText, setSpecsText] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [images, setImages] = useState<DraftImage[]>([]);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCategoryId(categories[0]?.id ?? "");
    setDescription("");
    setHighlightsText("");
    setSpecsText("");
    setIsFeatured(false);
    setIsPublished(true);
    setImages([]);
    setErrorMsg(null);
  };

  const openNew = () => {
    resetForm();
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setCategoryId(p.category_id);
    setDescription(p.description);
    setHighlightsText(p.highlights.join("\n"));
    setSpecsText(
      Object.entries(p.specifications)
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n"),
    );
    setIsFeatured(p.is_featured);
    setIsPublished(p.is_published);
    setImages(
      p.images.map((im) => ({
        storage_path: im.storage_path,
        preview_url: im.storage_path,
        alt_text: im.alt_text,
      })),
    );
    setErrorMsg(null);
    setShowForm(true);
  };

  const refreshList = async () => {
    const res = await fetch("/api/admin/products");
    const json = await res.json();
    if (res.ok && json.success) setProducts(json.data);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const highlights = highlightsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const specifications: Record<string, string> = {};
    for (const line of specsText.split("\n")) {
      const idx = line.indexOf(":");
      if (idx > 0) {
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim();
        if (k && v) specifications[k] = v;
      }
    }

    const payload = {
      name,
      category_id: categoryId,
      description,
      highlights,
      specifications,
      is_featured: isFeatured,
      is_published: isPublished,
      images: images.map((im, i) => ({
        storage_path: im.storage_path,
        alt_text: im.alt_text || name,
        sort_order: i,
      })),
    };

    try {
      const url = editingId ? `/api/admin/products/${editingId}` : "/api/admin/products";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json?.error?.message || "Failed to save product.");
        setSaving(false);
        return;
      }
      await refreshList();
      setShowForm(false);
      resetForm();
      setStatusMsg(editingId ? "Product updated." : "Product created.");
    } catch {
      setErrorMsg("Network error saving product.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete product "${p.name}"? This cannot be undone.`)) return;
    setErrorMsg(null);
    const res = await fetch(`/api/admin/products/${p.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setErrorMsg(json?.error?.message || "Failed to delete product.");
      return;
    }
    await refreshList();
    setStatusMsg(`Deleted "${p.name}".`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Showcase &amp; Products</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-mist-grey)" }}>
            Published works and photos power the homepage 3D Spiral Flux Showcase and Product Detail modal (enquiry-first, zero public prices).
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>Add Showcase Product</span>
        </button>
      </div>

      {statusMsg ? (
        <div className="rounded-lg px-4 py-2.5 text-xs" style={{ backgroundColor: "rgba(27,102,99,0.28)", border: "1px solid var(--accent-aquatic-sage)" }}>
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div className="rounded-lg px-4 py-2.5 text-xs text-red-200" style={{ backgroundColor: "rgba(185,28,28,0.25)", border: "1px solid rgba(248,113,113,0.45)" }}>
          {errorMsg}
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={handleSave} className="surface-card space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">
              {editingId ? "Edit Product" : "New Product"}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="rounded p-1.5 hover:bg-white/5">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider">Product Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider">Category *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#06191b] text-[#f3efe6]">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider">Description *</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider">
                Highlights (one per line)
              </label>
              <textarea
                rows={4}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                placeholder="Hand-selected natural driftwood&#10;Custom tank sizing on enquiry"
                className="mt-1.5 w-full rounded-lg px-3 py-2 text-xs"
                style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider">
                Specifications (`Key: Value`, one per line)
              </label>
              <textarea
                rows={4}
                value={specsText}
                onChange={(e) => setSpecsText(e.target.value)}
                placeholder="Glass Type: Extra-clear rimless&#10;Lighting: Full-spectrum LED"
                className="mt-1.5 w-full rounded-lg px-3 py-2 text-xs"
                style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider">
                Product Photographs ({images.length})
              </label>
              <ImageUploader
                folder="products"
                label="Add Product Photo"
                onUploaded={({ storagePath, publicUrl, fileName }) =>
                  setImages((prev) => [
                    ...prev,
                    { storage_path: storagePath, preview_url: publicUrl, alt_text: name || fileName },
                  ])
                }
              />
            </div>
            {images.length > 0 ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {images.map((im, idx) => (
                  <div
                    key={`${im.storage_path}-${idx}`}
                    className="rounded-lg p-2"
                    style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
                  >
                    <img src={im.preview_url || im.storage_path} alt={im.alt_text} className="h-28 w-full rounded object-cover" />
                    <input
                      type="text"
                      value={im.alt_text}
                      onChange={(e) =>
                        setImages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, alt_text: e.target.value } : item)),
                        )
                      }
                      placeholder="Alt text"
                      className="mt-2 w-full rounded px-2 py-1 text-xs"
                      style={{ backgroundColor: "var(--bg-deep-moss)", border: "1px solid var(--border-subtle)" }}
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="mt-1.5 text-[11px] text-red-400 hover:underline"
                    >
                      Remove photo
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#1b6663]"
              />
              <span>Featured product</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-[#1b6663]"
              />
              <span>Published on public storefront</span>
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn-primary rounded-lg px-5 py-2.5 text-xs font-semibold">
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Product"}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary rounded-lg px-5 py-2.5 text-xs">
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <div key={p.id} className="surface-card flex flex-col overflow-hidden rounded-xl">
            <div className="relative h-40 w-full bg-black/25">
              {p.images[0] ? (
                <img src={p.images[0].storage_path} alt={p.images[0].alt_text || p.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs" style={{ color: "var(--text-mist-grey)" }}>
                  No photo
                </div>
              )}
              <div className="absolute right-2 top-2 flex gap-1.5">
                {p.is_featured ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] text-amber-300">
                    <Star className="h-3 w-3" /> Featured
                  </span>
                ) : null}
                <span
                  className="rounded-full px-2 py-0.5 text-[10px]"
                  style={{
                    backgroundColor: p.is_published ? "rgba(16,185,129,0.22)" : "rgba(148,163,184,0.25)",
                    color: p.is_published ? "#6ee7b7" : "#cbd5e1",
                  }}
                >
                  {p.is_published ? "Published" : "Hidden"}
                </span>
              </div>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <p className="text-[11px] uppercase tracking-wider" style={{ color: "var(--accent-aquatic-sage)" }}>
                {p.category_name}
              </p>
              <h3 className="mt-1 text-base font-semibold">{p.name}</h3>
              <p className="mt-1.5 line-clamp-2 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                {p.description}
              </p>
              <div className="mt-auto flex items-center gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  className="inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                  style={{ border: "1px solid rgba(248,113,113,0.25)" }}
                  aria-label={`Delete ${p.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
