"use client";

import React, { useState } from "react";
import { Edit2, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { ImageUploader } from "@/components/shared/ImageUploader";
import type { Category } from "@/lib/types";

interface CategoryManagerProps {
  initialCategories: Category[];
  productCounts: Record<string, number>;
}

const DEFAULT_COLLECTION_COVERS: Record<string, string> = {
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

function getDisplayCover(cat: { slug?: string; image_url?: string }): string {
  if (cat.image_url?.trim()) return cat.image_url.trim();
  if (cat.slug && DEFAULT_COLLECTION_COVERS[cat.slug]) return DEFAULT_COLLECTION_COVERS[cat.slug];
  return "/images/collections/aquascaping.jpg";
}

export function CategoryManager({ initialCategories, productCounts }: CategoryManagerProps) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [counts, setCounts] = useState<Record<string, number>>(productCounts);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSlug, setEditingSlug] = useState<string>("");
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isPublished, setIsPublished] = useState(true);

  const [reassignTarget, setReassignTarget] = useState<{ cat: Category; toId: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const [cRes, pRes] = await Promise.all([fetch("/api/admin/categories"), fetch("/api/admin/products")]);
    const cJson = await cRes.json();
    const pJson = await pRes.json();
    if (cRes.ok && cJson.success) setCategories(cJson.data);
    if (pRes.ok && pJson.success) {
      const next: Record<string, number> = {};
      for (const p of pJson.data as Array<{ category_id: string }>) {
        next[p.category_id] = (next[p.category_id] ?? 0) + 1;
      }
      setCounts(next);
    }
  };

  const openNew = () => {
    setEditingId(null);
    setEditingSlug("");
    setName("");
    setDescription("");
    setImageUrl("");
    setPreviewUrl("");
    setSortOrder(categories.length + 1);
    setIsPublished(true);
    setErr(null);
    setShowForm(true);
  };

  const openEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditingSlug(cat.slug);
    setName(cat.name);
    setDescription(cat.description);
    setImageUrl(cat.image_url ?? "");
    setPreviewUrl(cat.image_url ?? "");
    setSortOrder(cat.sort_order);
    setIsPublished(cat.is_published);
    setErr(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const url = editingId ? `/api/admin/categories/${editingId}` : "/api/admin/categories";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          image_url: imageUrl,
          sort_order: Number(sortOrder) || 0,
          is_published: isPublished,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErr(json?.error?.message || "Failed to save category.");
        setSaving(false);
        return;
      }
      await reload();
      setShowForm(false);
      setMsg(editingId ? "Category updated — 3D Collections Wheel refreshed." : "Category created.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    setErr(null);
    setMsg(null);
    const refCount = counts[cat.id] ?? 0;
    if (refCount > 0) {
      const other = categories.find((c) => c.id !== cat.id);
      if (!other) {
        setErr("Cannot delete the only remaining category while products reference it.");
        return;
      }
      setReassignTarget({ cat, toId: other.id });
      return;
    }

    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    const res = await fetch(`/api/admin/categories/${cat.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setErr(json?.error?.message || "Unable to delete category.");
      return;
    }
    await reload();
    setMsg(`Deleted category "${cat.name}".`);
  };

  const confirmReassignDelete = async () => {
    if (!reassignTarget) return;
    const { cat, toId } = reassignTarget;
    const res = await fetch(`/api/admin/categories/${cat.id}?reassignTo=${encodeURIComponent(toId)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setErr(json?.error?.message || "Failed to reassign and delete category.");
      return;
    }
    setReassignTarget(null);
    await reload();
    setMsg(`Reassigned products and safely deleted "${cat.name}".`);
  };

  const formCoverPreview = previewUrl || getDisplayCover({ slug: editingSlug, image_url: imageUrl });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Collections &amp; Categories</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-mist-grey)" }}>
            Upload custom cover photos for the homepage 3D Image Wheel, reorder collections, and control public visibility.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </button>
      </div>

      {msg ? (
        <div className="rounded-lg px-4 py-2.5 text-xs" style={{ backgroundColor: "rgba(27,102,99,0.28)", border: "1px solid var(--accent-aquatic-sage)" }}>
          {msg}
        </div>
      ) : null}
      {err ? (
        <div className="rounded-lg px-4 py-2.5 text-xs text-red-200" style={{ backgroundColor: "rgba(185,28,28,0.25)", border: "1px solid rgba(248,113,113,0.45)" }}>
          {err}
        </div>
      ) : null}

      {reassignTarget ? (
        <div className="surface-card space-y-4 rounded-2xl p-6" style={{ borderColor: "var(--accent-driftwood)" }}>
          <h2 className="text-base font-semibold">
            Reassign {counts[reassignTarget.cat.id] ?? 0} product(s) before deleting &ldquo;{reassignTarget.cat.name}&rdquo;
          </h2>
          <select
            value={reassignTarget.toId}
            onChange={(e) => setReassignTarget({ ...reassignTarget, toId: e.target.value })}
            className="w-full rounded-lg px-3 py-2 text-sm"
            style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
          >
            {categories
              .filter((c) => c.id !== reassignTarget.cat.id)
              .map((c) => (
                <option key={c.id} value={c.id} className="bg-[#06191b] text-[#f3efe6]">
                  Move products to: {c.name}
                </option>
              ))}
          </select>
          <div className="flex gap-3">
            <button type="button" onClick={confirmReassignDelete} className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold">
              Reassign &amp; Delete Safely
            </button>
            <button type="button" onClick={() => setReassignTarget(null)} className="btn-secondary rounded-lg px-4 py-2 text-xs">
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={handleSave} className="surface-card space-y-5 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">{editingId ? "Edit Category" : "New Category"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="rounded p-1.5 hover:bg-white/5">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-5 md:grid-cols-12">
            {/* Cover Photo Upload Box (3D Image Wheel Card Artwork) */}
            <div className="space-y-3 md:col-span-4">
              <label className="block text-xs font-medium" style={{ color: "var(--text-natural-ivory)" }}>
                Collection Cover Picture
              </label>
              <div
                className="relative aspect-square w-full max-w-[200px] overflow-hidden rounded-xl"
                style={{
                  backgroundColor: "var(--bg-forest-abyss)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <img
                  src={formCoverPreview}
                  alt={name || "Category cover preview"}
                  className="h-full w-full object-cover"
                />
                <span
                  className="absolute bottom-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor: "rgba(6, 25, 27, 0.82)",
                    color: imageUrl ? "var(--accent-aquatic-sage)" : "var(--text-mist-grey)",
                  }}
                >
                  {imageUrl ? "Custom upload" : "Default studio photo"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ImageUploader
                  folder="categories"
                  label={imageUrl ? "Replace Photo" : "Upload Photo"}
                  onUploaded={({ storagePath, publicUrl }) => {
                    setImageUrl(storagePath);
                    setPreviewUrl(publicUrl);
                  }}
                />
                {imageUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl("");
                      setPreviewUrl("");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs hover:bg-white/5"
                    style={{
                      color: "var(--text-mist-grey)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Default</span>
                  </button>
                ) : null}
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--text-mist-grey)" }}>
                Displayed on the homepage 3D Collections Wheel. JPG, PNG or WebP up to 8 MB.
              </p>
            </div>

            {/* Category Metadata Fields */}
            <div className="space-y-4 md:col-span-8">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium">Category Name *</label>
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
                  <label className="block text-xs font-medium">Sort Order</label>
                  <input
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm tabular-nums"
                    style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm leading-relaxed"
                  style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 accent-[#1b6663]"
                />
                <span>Visible on public storefront 3D wheel</span>
              </label>
              <div className="flex gap-3 pt-1">
                <button type="submit" disabled={saving} className="btn-primary rounded-lg px-5 py-2 text-xs font-semibold">
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Category"}
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary rounded-lg px-5 py-2 text-xs">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : null}

      <div className="surface-card divide-y divide-[#7eb5a0]/[0.16] rounded-2xl">
        {categories.map((cat) => {
          const thumb = getDisplayCover(cat);
          const hasCustom = Boolean(cat.image_url?.trim());
          return (
            <div key={cat.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-4">
                <img
                  src={thumb}
                  alt={cat.name}
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  style={{ border: "1px solid var(--border-subtle)" }}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs tabular-nums opacity-60">#{cat.sort_order}</span>
                    <h3 className="text-sm font-semibold">{cat.name}</h3>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px]"
                      style={{
                        backgroundColor: "rgba(126,181,160,0.12)",
                        color: "var(--accent-aquatic-sage)",
                      }}
                    >
                      {counts[cat.id] ?? 0} product(s)
                    </span>
                    {hasCustom ? (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px]"
                        style={{
                          backgroundColor: "rgba(27,102,99,0.32)",
                          color: "var(--text-natural-ivory)",
                        }}
                      >
                        Custom photo
                      </span>
                    ) : null}
                    {!cat.is_published ? (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">Hidden</span>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                    {cat.description}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(cat)}
                  className="btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit &amp; Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat)}
                  className="inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                  style={{ border: "1px solid rgba(248,113,113,0.25)" }}
                  aria-label={`Delete ${cat.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
