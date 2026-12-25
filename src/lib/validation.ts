import { z } from "zod";
import type { SiteContentKey } from "./types";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const CUSTOMER_UPLOAD_MAX_BYTES = 5 * 1024 * 1024; // 5 MB (TDD §7.4)
export const ADMIN_UPLOAD_MAX_BYTES = 8 * 1024 * 1024; // 8 MB (TDD §7.4)

export const RETRY_SCHEDULE_MINUTES = [0, 1, 5, 15, 60] as const;
export const MAX_NOTIFICATION_ATTEMPTS = RETRY_SCHEDULE_MINUTES.length;

export function calculateRetryDelayMinutes(attemptNumber: number): number | null {
  if (attemptNumber < 1) return 0;
  if (attemptNumber >= MAX_NOTIFICATION_ATTEMPTS) return null;
  return RETRY_SCHEDULE_MINUTES[attemptNumber] ?? 60;
}

/**
 * Generates clean, URL-safe lowercase slugs for categories, products, and gallery projects.
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/**
 * Normalizes Indian (10-digit mobile, 0-prefixed, or +91) and international E.164 phone numbers.
 * Returns null if the input does not represent a plausible telephone number.
 */
export function normalizePhoneNumber(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[\s\-().]/g, "");

  // 10-digit Indian mobile number starting with 6-9
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  // 0-prefixed 11-digit Indian mobile number
  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned.slice(1)}`;
  }
  // 91-prefixed without plus
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  // +91 Indian mobile number
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return cleaned;
  }
  // General valid international E.164 (+ followed by 8 to 15 digits)
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

/**
 * Builds direct WhatsApp Click-to-Chat URL (PRD §5.4 & TDD §10.6).
 */
export function buildWhatsAppUrl(
  businessNumber: string,
  options?: { productName?: string; categoryName?: string; customMessage?: string },
): string {
  const digits = businessNumber.replace(/[^\d]/g, "");
  let text: string;
  if (options?.customMessage) {
    text = options.customMessage;
  } else if (options?.productName) {
    text = `Hello EcoGlass Garden, I am interested in your ${options.productName}. Please share the details and quotation.`;
  } else if (options?.categoryName) {
    text = `Hello EcoGlass Garden, I would like to enquire about ${options.categoryName}. Please share details.`;
  } else {
    text = "Hello EcoGlass Garden, I would like to enquire about your aquatic products and custom aquarium services.";
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Inspects true binary file signatures (magic bytes) rather than trusting file extensions (TDD §7.4).
 */
export function detectImageSignature(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function validateUploadMetadata(
  contentType: string,
  fileSize: number,
  maxBytes: number,
): { ok: true; mime: AllowedImageMime } | { ok: false; error: string } {
  const normalized = contentType.toLowerCase().trim() === "image/jpg" ? "image/jpeg" : contentType.toLowerCase().trim();
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalized)) {
    return { ok: false, error: "Only JPG, PNG, and WebP images are supported." };
  }
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return { ok: false, error: "Uploaded file cannot be empty." };
  }
  if (fileSize > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `Image exceeds the ${mb} MB size limit.` };
  }
  return { ok: true, mime: normalized as AllowedImageMime };
}

export function mimeToExtension(mime: AllowedImageMime): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}

export const uploadIntentRequestSchema = z.object({
  fileName: z.string().trim().min(1, "Filename is required").max(200),
  contentType: z.string().trim().min(1),
  fileSize: z.number().int().positive().max(CUSTOMER_UPLOAD_MAX_BYTES, "Reference image must be 5 MB or smaller."),
});

export const adminUploadSignSchema = z.object({
  folder: z.enum(["categories", "products", "services", "studio", "gallery", "banners"]),
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1),
  fileSize: z.number().int().positive().max(ADMIN_UPLOAD_MAX_BYTES, "Admin image must be 8 MB or smaller."),
});

export const enquirySubmissionSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter your full name (at least 2 characters).")
    .max(120, "Name is too long."),
  phone: z
    .string()
    .trim()
    .min(8, "Please enter a valid phone number.")
    .max(24, "Phone number is too long.")
    .refine((val) => normalizePhoneNumber(val) !== null, {
      message: "Enter a valid 10-digit Indian mobile number or international number (+...).",
    }),
  categoryId: z.string().trim().min(1, "Please select a product or service category."),
  message: z
    .string()
    .trim()
    .min(10, "Please describe your requirements (at least 10 characters).")
    .max(2000, "Requirements message must be under 2,000 characters."),
  uploadIntentId: z.string().trim().optional().nullable(),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "Please accept the privacy notice before submitting your enquiry." }),
  }),
  captchaToken: z.string().trim().optional().nullable(),
  websiteHoneypot: z.string().optional(),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(100),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(800).default(""),
  image_url: z.string().trim().max(600).default(""),
  sort_order: z.number().int().min(0).max(999).default(0),
  is_published: z.boolean().default(true),
});

export const productImageInputSchema = z.object({
  storage_path: z.string().trim().min(1).max(500),
  alt_text: z.string().trim().max(240).default(""),
  sort_order: z.number().int().min(0).default(0),
});

export const productInputSchema = z.object({
  category_id: z.string().trim().min(1, "Category is required."),
  name: z.string().trim().min(2, "Product name must be at least 2 characters.").max(160),
  slug: z.string().trim().max(180).optional(),
  description: z.string().trim().min(10, "Description must be at least 10 characters.").max(3000),
  highlights: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
  specifications: z.record(z.string().trim().min(1).max(80), z.string().trim().min(1).max(200)).default({}),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(true),
  images: z.array(productImageInputSchema).max(10).default([]),
});

export const galleryProjectInputSchema = z.object({
  title: z.string().trim().min(2, "Project title must be at least 2 characters.").max(160),
  slug: z.string().trim().max(180).optional(),
  description: z.string().trim().min(10, "Project description must be at least 10 characters.").max(2500),
  is_published: z.boolean().default(true),
  sort_order: z.number().int().min(0).max(999).default(0),
  images: z.array(productImageInputSchema).max(12).default([]),
});

export const SITE_CONTENT_KEYS: SiteContentKey[] = [
  "hero",
  "showcase",
  "services",
  "about",
  "contact",
  "business_information",
  "banners",
];

export function isSiteContentKey(key: string): key is SiteContentKey {
  return (SITE_CONTENT_KEYS as string[]).includes(key);
}

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}
