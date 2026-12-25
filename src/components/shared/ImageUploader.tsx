"use client";

import React, { useState } from "react";
import { Upload } from "lucide-react";
import { ADMIN_UPLOAD_MAX_BYTES } from "@/lib/validation";

interface ImageUploaderProps {
  folder: "categories" | "products" | "services" | "studio" | "gallery" | "banners";
  onUploaded: (result: { storagePath: string; publicUrl: string; fileName: string }) => void;
  label?: string;
}

export function ImageUploader({ folder, onUploaded, label = "Upload Image" }: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type.toLowerCase())) {
      setError("Only JPG, PNG, and WebP images are supported.");
      e.target.value = "";
      return;
    }
    if (file.size > ADMIN_UPLOAD_MAX_BYTES) {
      setError("Admin image must be 8 MB or smaller.");
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const signRes = await fetch("/api/admin/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folder,
          fileName: file.name,
          contentType: file.type,
          fileSize: file.size,
        }),
      });
      const signJson = await signRes.json();
      if (!signRes.ok || !signJson.success) {
        setError(signJson?.error?.message || "Failed to generate signed upload URL.");
        setUploading(false);
        return;
      }

      const putRes = await fetch(signJson.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) {
        setError("Image upload failed. Please try again.");
        setUploading(false);
        return;
      }

      onUploaded({
        storagePath: signJson.data.storagePath,
        publicUrl: signJson.data.publicUrl,
        fileName: file.name,
      });
      e.target.value = "";
    } catch {
      setError("Network error while uploading image.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="btn-secondary inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium">
        <Upload className="h-3.5 w-3.5" />
        <span>{uploading ? "Uploading..." : label}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={uploading}
          onChange={handleFile}
          className="sr-only"
        />
      </label>
      {error ? <p className="mt-1 text-xs text-red-400">{error}</p> : null}
    </div>
  );
}
