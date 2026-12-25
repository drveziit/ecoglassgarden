"use client";

import React, { useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { ImageUploader } from "@/components/shared/ImageUploader";
import type { GalleryProject } from "@/lib/types";

export function GalleryManager({ initialProjects }: { initialProjects: GalleryProject[] }) {
  const [projects, setProjects] = useState<GalleryProject[]>(initialProjects);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isPublished, setIsPublished] = useState(true);
  const [images, setImages] = useState<Array<{ storage_path: string; alt_text: string }>>([]);

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const reload = async () => {
    const res = await fetch("/api/admin/gallery");
    const json = await res.json();
    if (res.ok && json.success) setProjects(json.data);
  };

  const openNew = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setSortOrder(projects.length + 1);
    setIsPublished(true);
    setImages([]);
    setErr(null);
    setShowForm(true);
  };

  const openEdit = (gp: GalleryProject) => {
    setEditingId(gp.id);
    setTitle(gp.title);
    setDescription(gp.description);
    setSortOrder(gp.sort_order);
    setIsPublished(gp.is_published);
    setImages(gp.images.map((im) => ({ storage_path: im.storage_path, alt_text: im.alt_text })));
    setErr(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const url = editingId ? `/api/admin/gallery/${editingId}` : "/api/admin/gallery";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          sort_order: Number(sortOrder) || 0,
          is_published: isPublished,
          images: images.map((im, i) => ({
            storage_path: im.storage_path,
            alt_text: im.alt_text || title,
            sort_order: i,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErr(json?.error?.message || "Failed to save gallery project.");
        setSaving(false);
        return;
      }
      await reload();
      setShowForm(false);
      setMsg(editingId ? "Gallery project updated." : "Gallery project added.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (gp: GalleryProject) => {
    if (!window.confirm(`Delete authentic project "${gp.title}"?`)) return;
    const res = await fetch(`/api/admin/gallery/${gp.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setErr(json?.error?.message || "Failed to delete project.");
      return;
    }
    await reload();
    setMsg(`Deleted "${gp.title}".`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Authentic Aquarium Creations</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-mist-grey)" }}>
            Upload and manage real EcoGlass Garden completed projects only (never stock imagery).
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>Add Creation</span>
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

      {showForm ? (
        <form onSubmit={handleSave} className="surface-card space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">
              {editingId ? "Edit Gallery Project" : "New Gallery Project"}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="rounded p-1.5 hover:bg-white/5">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider">Project Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider">Display Order</label>
              <input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--bg-forest-abyss)", border: "1px solid var(--border-subtle)" }}
              />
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
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider">
                Project Photographs ({images.length})
              </label>
              <ImageUploader
                folder="gallery"
                label="Upload Project Photo"
                onUploaded={({ storagePath, fileName }) =>
                  setImages((prev) => [...prev, { storage_path: storagePath, alt_text: title || fileName }])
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
                    <img src={im.storage_path} alt={im.alt_text} className="h-32 w-full rounded object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="mt-2 text-[11px] text-red-400 hover:underline"
                    >
                      Remove photo
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 accent-[#1b6663]"
            />
            <span>Published in public gallery</span>
          </label>
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="btn-primary rounded-lg px-5 py-2 text-xs font-semibold">
              {saving ? "Saving..." : "Save Project"}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary rounded-lg px-5 py-2 text-xs">
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((gp) => (
          <div key={gp.id} className="surface-card flex flex-col overflow-hidden rounded-xl">
            <div className="relative h-48 w-full bg-black/25">
              {gp.images[0] ? (
                <img src={gp.images[0].storage_path} alt={gp.images[0].alt_text || gp.title} className="h-full w-full object-cover" />
              ) : null}
              <span className="absolute right-2 top-2 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px]">
                {gp.images.length} photo(s) · {gp.is_published ? "Published" : "Hidden"}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <h3 className="text-base font-semibold">{gp.title}</h3>
              <p className="mt-1.5 line-clamp-3 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                {gp.description}
              </p>
              <div className="mt-auto flex items-center gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => openEdit(gp)}
                  className="btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(gp)}
                  className="inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                  style={{ border: "1px solid rgba(248,113,113,0.25)" }}
                  aria-label={`Delete ${gp.title}`}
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
