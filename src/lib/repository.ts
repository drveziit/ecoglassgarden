import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createInitialSeedData, type LocalStoreData } from "./seed";
import { createSupabaseAdminClient, isSupabaseConfigured } from "./supabase";
import type {
  Category,
  Enquiry,
  GalleryProject,
  NotificationOutboxJob,
  Product,
  SiteContentKey,
  SiteContentMap,
} from "./types";
import {
  ADMIN_UPLOAD_MAX_BYTES,
  CUSTOMER_UPLOAD_MAX_BYTES,
  detectImageSignature,
  mimeToExtension,
  slugify,
  validateUploadMetadata,
  type AllowedImageMime,
} from "./validation";
import { dispatchWhatsAppNotification } from "./whatsapp";

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const LOCAL_STORE_FILE = path.join(LOCAL_DATA_DIR, "store.json");
const LOCAL_PUBLIC_UPLOADS = path.join(process.cwd(), "public", "uploads");
const LOCAL_PRIVATE_UPLOADS = path.join(LOCAL_DATA_DIR, "private-uploads");

function ensureLocalStore(): LocalStoreData {
  fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  if (!fs.existsSync(LOCAL_STORE_FILE)) {
    const initial = createInitialSeedData();
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(LOCAL_STORE_FILE, "utf8");
  return JSON.parse(raw) as LocalStoreData;
}

function writeLocalStore(data: LocalStoreData): void {
  fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  const tmp = `${LOCAL_STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, LOCAL_STORE_FILE);
}

function uniqueSlug(base: string, existingSlugs: Set<string>): string {
  const clean = slugify(base) || "item";
  if (!existingSlugs.has(clean)) return clean;
  let i = 2;
  while (existingSlugs.has(`${clean}-${i}`)) i++;
  return `${clean}-${i}`;
}

export function resolvePublicAssetUrl(storagePath: string): string {
  if (!storagePath) return "";
  if (storagePath.startsWith("http://") || storagePath.startsWith("https://") || storagePath.startsWith("/")) {
    return storagePath;
  }
  if (isSupabaseConfigured()) {
    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/+$/, "");
    return `${baseUrl}/storage/v1/object/public/public-assets/${storagePath}`;
  }
  return `/uploads/${storagePath}`;
}

// ===========================================================================
// CATEGORIES (TDD v2.0: Supports cover image_url with zero-downtime fallback)
// ===========================================================================
async function readFallbackCategoryCovers(sb: ReturnType<typeof createSupabaseAdminClient>): Promise<Record<string, string>> {
  const { data } = await sb
    .from("site_content")
    .select("content_value")
    .eq("content_key", "category_covers")
    .maybeSingle();
  const val = data?.content_value;
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, string>) : {};
}

async function saveFallbackCategoryCover(
  sb: ReturnType<typeof createSupabaseAdminClient>,
  categoryId: string,
  imageUrl: string,
): Promise<void> {
  const covers = await readFallbackCategoryCovers(sb);
  if (imageUrl) {
    covers[categoryId] = imageUrl;
  } else {
    delete covers[categoryId];
  }
  await sb
    .from("site_content")
    .upsert({ content_key: "category_covers", content_value: covers }, { onConflict: "content_key" });
}

export async function listCategories(includeUnpublished = false): Promise<Category[]> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    let q = sb.from("categories").select("*").order("sort_order", { ascending: true }).order("name", { ascending: true });
    if (!includeUnpublished) q = q.eq("is_published", true);
    const [{ data, error }, fallbackCovers] = await Promise.all([q, readFallbackCategoryCovers(sb)]);
    if (error) throw new Error(error.message);
    return ((data ?? []) as Category[]).map((c) => {
      const rawUrl = (c.image_url ?? "").trim() || (fallbackCovers[c.id] ?? "").trim();
      return {
        ...c,
        image_url: rawUrl ? resolvePublicAssetUrl(rawUrl) : "",
      };
    });
  }
  const store = ensureLocalStore();
  return store.categories
    .filter((c) => includeUnpublished || c.is_published)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
    .map((c) => ({
      ...c,
      image_url: c.image_url ? resolvePublicAssetUrl(c.image_url) : "",
    }));
}

export async function createCategory(input: {
  name: string;
  slug?: string;
  description: string;
  image_url?: string;
  sort_order: number;
  is_published: boolean;
}): Promise<Category> {
  const existing = await listCategories(true);
  const slug = uniqueSlug(input.slug || input.name, new Set(existing.map((c) => c.slug)));
  const now = new Date().toISOString();
  const cleanImg = (input.image_url ?? "").trim();

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const baseRow = {
      name: input.name,
      slug,
      description: input.description,
      sort_order: input.sort_order,
      is_published: input.is_published,
    };
    const { data, error } = await sb
      .from("categories")
      .insert({ ...baseRow, image_url: cleanImg })
      .select("*")
      .single();

    if (error && /image_url/i.test(error.message)) {
      // Zero-downtime fallback if 004_tdd_v2_schema.sql hasn't been executed yet
      const { data: fallbackRow, error: fbErr } = await sb
        .from("categories")
        .insert(baseRow)
        .select("*")
        .single();
      if (fbErr || !fallbackRow) throw new Error(fbErr?.message || "Failed to create category.");
      if (cleanImg) await saveFallbackCategoryCover(sb, (fallbackRow as Category).id, cleanImg);
      return {
        ...(fallbackRow as Category),
        image_url: cleanImg ? resolvePublicAssetUrl(cleanImg) : "",
      };
    }
    if (error) throw new Error(error.message);
    const created = data as Category;
    return {
      ...created,
      image_url: created.image_url ? resolvePublicAssetUrl(created.image_url) : "",
    };
  }

  const store = ensureLocalStore();
  const created: Category = {
    id: crypto.randomUUID(),
    name: input.name,
    slug,
    description: input.description,
    image_url: cleanImg,
    sort_order: input.sort_order,
    is_published: input.is_published,
    created_at: now,
    updated_at: now,
  };
  store.categories.push(created);
  writeLocalStore(store);
  return {
    ...created,
    image_url: cleanImg ? resolvePublicAssetUrl(cleanImg) : "",
  };
}

export async function updateCategory(
  id: string,
  patch: Partial<{ name: string; slug: string; description: string; image_url: string; sort_order: number; is_published: boolean }>,
): Promise<Category | null> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const updatePayload: Record<string, unknown> = { ...patch };
    if (patch.slug !== undefined) updatePayload.slug = slugify(patch.slug);
    const { data, error } = await sb
      .from("categories")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error && /image_url/i.test(error.message)) {
      const { image_url: imgVal, ...rest } = updatePayload;
      let row: Category | null = null;
      if (Object.keys(rest).length > 0) {
        const { data: fbRow, error: fbErr } = await sb
          .from("categories")
          .update(rest)
          .eq("id", id)
          .select("*")
          .maybeSingle();
        if (fbErr) throw new Error(fbErr.message);
        row = (fbRow as Category | null) ?? null;
      } else {
        const { data: curRow } = await sb.from("categories").select("*").eq("id", id).maybeSingle();
        row = (curRow as Category | null) ?? null;
      }
      if (!row) return null;
      const cleanImg = typeof imgVal === "string" ? imgVal.trim() : "";
      await saveFallbackCategoryCover(sb, id, cleanImg);
      return {
        ...row,
        image_url: cleanImg ? resolvePublicAssetUrl(cleanImg) : "",
      };
    }

    if (error) throw new Error(error.message);
    if (!data) return null;
    if (patch.image_url !== undefined) {
      await saveFallbackCategoryCover(sb, id, patch.image_url.trim()).catch(() => {});
    }
    const updated = data as Category;
    return {
      ...updated,
      image_url: updated.image_url ? resolvePublicAssetUrl(updated.image_url) : "",
    };
  }

  const store = ensureLocalStore();
  const idx = store.categories.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const current = store.categories[idx];
  const nextSlug =
    patch.slug && patch.slug !== current.slug
      ? uniqueSlug(patch.slug, new Set(store.categories.filter((c) => c.id !== id).map((c) => c.slug)))
      : current.slug;
  const updated: Category = {
    ...current,
    ...patch,
    slug: nextSlug,
    updated_at: new Date().toISOString(),
  };
  store.categories[idx] = updated;
  writeLocalStore(store);
  return {
    ...updated,
    image_url: updated.image_url ? resolvePublicAssetUrl(updated.image_url) : "",
  };
}

export async function deleteCategorySafe(
  id: string,
  reassignToCategoryId?: string | null,
): Promise<{ ok: true } | { ok: false; code: "NOT_FOUND" | "CATEGORY_IN_USE" | "INVALID_REASSIGN"; message: string; productCount?: number }> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: cat } = await sb.from("categories").select("id").eq("id", id).maybeSingle();
    if (!cat) return { ok: false, code: "NOT_FOUND", message: "Category not found." };

    const { count } = await sb
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("category_id", id);

    if ((count ?? 0) > 0) {
      if (!reassignToCategoryId || reassignToCategoryId === id) {
        return {
          ok: false,
          code: "CATEGORY_IN_USE",
          message: `Cannot delete category while ${count} product(s) still reference it. Reassign those products first.`,
          productCount: count ?? 0,
        };
      }
      const { data: targetCat } = await sb.from("categories").select("id").eq("id", reassignToCategoryId).maybeSingle();
      if (!targetCat) {
        return { ok: false, code: "INVALID_REASSIGN", message: "Target reassignment category does not exist." };
      }
      const { error: reErr } = await sb
        .from("products")
        .update({ category_id: reassignToCategoryId })
        .eq("category_id", id);
      if (reErr) throw new Error(reErr.message);
    }

    const { error: delErr } = await sb.from("categories").delete().eq("id", id);
    if (delErr) throw new Error(delErr.message);
    return { ok: true };
  }

  const store = ensureLocalStore();
  const exists = store.categories.some((c) => c.id === id);
  if (!exists) return { ok: false, code: "NOT_FOUND", message: "Category not found." };

  const referencing = store.products.filter((p) => p.category_id === id);
  if (referencing.length > 0) {
    if (!reassignToCategoryId || reassignToCategoryId === id) {
      return {
        ok: false,
        code: "CATEGORY_IN_USE",
        message: `Cannot delete category while ${referencing.length} product(s) still reference it. Reassign those products first.`,
        productCount: referencing.length,
      };
    }
    if (!store.categories.some((c) => c.id === reassignToCategoryId)) {
      return { ok: false, code: "INVALID_REASSIGN", message: "Target reassignment category does not exist." };
    }
    for (const p of referencing) {
      p.category_id = reassignToCategoryId;
      p.updated_at = new Date().toISOString();
    }
  }

  store.categories = store.categories.filter((c) => c.id !== id);
  writeLocalStore(store);
  return { ok: true };
}

// ===========================================================================
// PRODUCTS
// ===========================================================================
function enrichProducts(products: Product[], categories: Category[]): Product[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return products.map((p) => {
    const cat = catMap.get(p.category_id);
    return {
      ...p,
      category_name: cat?.name,
      category_slug: cat?.slug,
      images: [...(p.images ?? [])]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((img) => ({
          ...img,
          storage_path: resolvePublicAssetUrl(img.storage_path),
        })),
    };
  });
}

export async function listProducts(options?: {
  includeUnpublished?: boolean;
  categorySlug?: string;
  featuredOnly?: boolean;
}): Promise<Product[]> {
  const includeUnpublished = options?.includeUnpublished ?? false;

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const categories = await listCategories(true);
    let q = sb
      .from("products")
      .select("*, images:product_images(*)")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });
    if (!includeUnpublished) q = q.eq("is_published", true);
    if (options?.featuredOnly) q = q.eq("is_featured", true);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    let items = enrichProducts((data ?? []) as Product[], categories);
    if (options?.categorySlug) {
      items = items.filter((p) => p.category_slug === options.categorySlug);
    }
    return items;
  }

  const store = ensureLocalStore();
  let items = enrichProducts(store.products, store.categories);
  if (!includeUnpublished) items = items.filter((p) => p.is_published);
  if (options?.featuredOnly) items = items.filter((p) => p.is_featured);
  if (options?.categorySlug) items = items.filter((p) => p.category_slug === options.categorySlug);
  return items.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || b.created_at.localeCompare(a.created_at));
}

export async function getProductBySlug(slug: string, includeUnpublished = false): Promise<Product | null> {
  const all = await listProducts({ includeUnpublished });
  return all.find((p) => p.slug === slug) ?? null;
}

export async function getProductById(id: string): Promise<Product | null> {
  const all = await listProducts({ includeUnpublished: true });
  return all.find((p) => p.id === id) ?? null;
}

export async function createProduct(input: {
  category_id: string;
  name: string;
  slug?: string;
  description: string;
  highlights: string[];
  specifications: Record<string, string>;
  is_featured: boolean;
  is_published: boolean;
  images: Array<{ storage_path: string; alt_text: string; sort_order: number }>;
}): Promise<Product> {
  const existing = await listProducts({ includeUnpublished: true });
  const slug = uniqueSlug(input.slug || input.name, new Set(existing.map((p) => p.slug)));
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: prod, error } = await sb
      .from("products")
      .insert({
        category_id: input.category_id,
        name: input.name,
        slug,
        description: input.description,
        highlights: input.highlights,
        specifications: input.specifications,
        is_featured: input.is_featured,
        is_published: input.is_published,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (input.images.length > 0) {
      const { error: imgErr } = await sb.from("product_images").insert(
        input.images.map((im, idx) => ({
          product_id: prod.id,
          storage_path: im.storage_path,
          alt_text: im.alt_text || input.name,
          sort_order: im.sort_order ?? idx,
        })),
      );
      if (imgErr) throw new Error(imgErr.message);
    }
    return (await getProductById(prod.id))!;
  }

  const store = ensureLocalStore();
  const prodId = crypto.randomUUID();
  const created: Product = {
    id: prodId,
    category_id: input.category_id,
    name: input.name,
    slug,
    description: input.description,
    highlights: input.highlights,
    specifications: input.specifications,
    is_featured: input.is_featured,
    is_published: input.is_published,
    images: input.images.map((im, idx) => ({
      id: crypto.randomUUID(),
      product_id: prodId,
      storage_path: im.storage_path,
      alt_text: im.alt_text || input.name,
      sort_order: im.sort_order ?? idx,
      created_at: now,
    })),
    created_at: now,
    updated_at: now,
  };
  store.products.unshift(created);
  writeLocalStore(store);
  return enrichProducts([created], store.categories)[0];
}

export async function updateProduct(
  id: string,
  patch: Partial<{
    category_id: string;
    name: string;
    slug: string;
    description: string;
    highlights: string[];
    specifications: Record<string, string>;
    is_featured: boolean;
    is_published: boolean;
    images: Array<{ storage_path: string; alt_text: string; sort_order: number }>;
  }>,
): Promise<Product | null> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { images, ...fields } = patch;
    if (fields.slug) fields.slug = slugify(fields.slug);
    const { data: prod, error } = await sb.from("products").update(fields).eq("id", id).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!prod) return null;

    if (images !== undefined) {
      await sb.from("product_images").delete().eq("product_id", id);
      if (images.length > 0) {
        const { error: imgErr } = await sb.from("product_images").insert(
          images.map((im, idx) => ({
            product_id: id,
            storage_path: im.storage_path,
            alt_text: im.alt_text,
            sort_order: im.sort_order ?? idx,
          })),
        );
        if (imgErr) throw new Error(imgErr.message);
      }
    }
    return getProductById(id);
  }

  const store = ensureLocalStore();
  const idx = store.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const current = store.products[idx];
  const now = new Date().toISOString();
  const nextSlug =
    patch.slug && patch.slug !== current.slug
      ? uniqueSlug(patch.slug, new Set(store.products.filter((p) => p.id !== id).map((p) => p.slug)))
      : current.slug;

  const updated: Product = {
    ...current,
    ...(patch.category_id !== undefined ? { category_id: patch.category_id } : {}),
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    slug: nextSlug,
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.highlights !== undefined ? { highlights: patch.highlights } : {}),
    ...(patch.specifications !== undefined ? { specifications: patch.specifications } : {}),
    ...(patch.is_featured !== undefined ? { is_featured: patch.is_featured } : {}),
    ...(patch.is_published !== undefined ? { is_published: patch.is_published } : {}),
    ...(patch.images !== undefined
      ? {
          images: patch.images.map((im, i) => ({
            id: crypto.randomUUID(),
            product_id: id,
            storage_path: im.storage_path,
            alt_text: im.alt_text || current.name,
            sort_order: im.sort_order ?? i,
            created_at: now,
          })),
        }
      : {}),
    updated_at: now,
  };
  store.products[idx] = updated;
  writeLocalStore(store);
  return enrichProducts([updated], store.categories)[0];
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: imgs } = await sb.from("product_images").select("storage_path").eq("product_id", id);
    const { data, error } = await sb.from("products").delete().eq("id", id).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return false;
    // TDD §5.5: remove storage files only AFTER DB relation is safely removed
    const toRemove = (imgs ?? [])
      .map((r) => r.storage_path as string)
      .filter((p) => p && !p.startsWith("/") && !p.startsWith("http"));
    if (toRemove.length > 0) {
      await sb.storage.from("public-assets").remove(toRemove).catch(() => {});
    }
    return true;
  }

  const store = ensureLocalStore();
  const before = store.products.length;
  store.products = store.products.filter((p) => p.id !== id);
  if (store.products.length === before) return false;
  writeLocalStore(store);
  return true;
}

// ===========================================================================
// GALLERY PROJECTS
// ===========================================================================
export async function listGalleryProjects(includeUnpublished = false): Promise<GalleryProject[]> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    let q = sb
      .from("gallery_projects")
      .select("*, images:gallery_images(*)")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (!includeUnpublished) q = q.eq("is_published", true);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return ((data ?? []) as GalleryProject[]).map((gp) => ({
      ...gp,
      images: [...(gp.images ?? [])]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((im) => ({ ...im, storage_path: resolvePublicAssetUrl(im.storage_path) })),
    }));
  }

  const store = ensureLocalStore();
  return store.gallery_projects
    .filter((gp) => includeUnpublished || gp.is_published)
    .sort((a, b) => a.sort_order - b.sort_order || b.created_at.localeCompare(a.created_at))
    .map((gp) => ({
      ...gp,
      images: [...gp.images]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((im) => ({ ...im, storage_path: resolvePublicAssetUrl(im.storage_path) })),
    }));
}

export async function createGalleryProject(input: {
  title: string;
  slug?: string;
  description: string;
  is_published: boolean;
  sort_order: number;
  images: Array<{ storage_path: string; alt_text: string; sort_order: number }>;
}): Promise<GalleryProject> {
  const existing = await listGalleryProjects(true);
  const slug = uniqueSlug(input.slug || input.title, new Set(existing.map((g) => g.slug)));
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: gp, error } = await sb
      .from("gallery_projects")
      .insert({
        title: input.title,
        slug,
        description: input.description,
        is_published: input.is_published,
        sort_order: input.sort_order,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (input.images.length > 0) {
      const { error: imgErr } = await sb.from("gallery_images").insert(
        input.images.map((im, idx) => ({
          project_id: gp.id,
          storage_path: im.storage_path,
          alt_text: im.alt_text || input.title,
          sort_order: im.sort_order ?? idx,
        })),
      );
      if (imgErr) throw new Error(imgErr.message);
    }
    const list = await listGalleryProjects(true);
    return list.find((item) => item.id === gp.id)!;
  }

  const store = ensureLocalStore();
  const id = crypto.randomUUID();
  const created: GalleryProject = {
    id,
    title: input.title,
    slug,
    description: input.description,
    is_published: input.is_published,
    sort_order: input.sort_order,
    images: input.images.map((im, idx) => ({
      id: crypto.randomUUID(),
      project_id: id,
      storage_path: im.storage_path,
      alt_text: im.alt_text || input.title,
      sort_order: im.sort_order ?? idx,
      created_at: now,
    })),
    created_at: now,
    updated_at: now,
  };
  store.gallery_projects.push(created);
  writeLocalStore(store);
  return created;
}

export async function updateGalleryProject(
  id: string,
  patch: Partial<{
    title: string;
    slug: string;
    description: string;
    is_published: boolean;
    sort_order: number;
    images: Array<{ storage_path: string; alt_text: string; sort_order: number }>;
  }>,
): Promise<GalleryProject | null> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { images, ...fields } = patch;
    if (fields.slug) fields.slug = slugify(fields.slug);
    const { data, error } = await sb.from("gallery_projects").update(fields).eq("id", id).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;

    if (images !== undefined) {
      await sb.from("gallery_images").delete().eq("project_id", id);
      if (images.length > 0) {
        const { error: imgErr } = await sb.from("gallery_images").insert(
          images.map((im, idx) => ({
            project_id: id,
            storage_path: im.storage_path,
            alt_text: im.alt_text,
            sort_order: im.sort_order ?? idx,
          })),
        );
        if (imgErr) throw new Error(imgErr.message);
      }
    }
    const list = await listGalleryProjects(true);
    return list.find((g) => g.id === id) ?? null;
  }

  const store = ensureLocalStore();
  const idx = store.gallery_projects.findIndex((g) => g.id === id);
  if (idx === -1) return null;
  const current = store.gallery_projects[idx];
  const now = new Date().toISOString();
  const updated: GalleryProject = {
    ...current,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.is_published !== undefined ? { is_published: patch.is_published } : {}),
    ...(patch.sort_order !== undefined ? { sort_order: patch.sort_order } : {}),
    ...(patch.images !== undefined
      ? {
          images: patch.images.map((im, i) => ({
            id: crypto.randomUUID(),
            project_id: id,
            storage_path: im.storage_path,
            alt_text: im.alt_text || current.title,
            sort_order: im.sort_order ?? i,
            created_at: now,
          })),
        }
      : {}),
    updated_at: now,
  };
  store.gallery_projects[idx] = updated;
  writeLocalStore(store);
  return updated;
}

export async function deleteGalleryProject(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: imgs } = await sb.from("gallery_images").select("storage_path").eq("project_id", id);
    const { data, error } = await sb.from("gallery_projects").delete().eq("id", id).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return false;
    const toRemove = (imgs ?? [])
      .map((r) => r.storage_path as string)
      .filter((p) => p && !p.startsWith("/") && !p.startsWith("http"));
    if (toRemove.length > 0) {
      await sb.storage.from("public-assets").remove(toRemove).catch(() => {});
    }
    return true;
  }

  const store = ensureLocalStore();
  const before = store.gallery_projects.length;
  store.gallery_projects = store.gallery_projects.filter((g) => g.id !== id);
  if (store.gallery_projects.length === before) return false;
  writeLocalStore(store);
  return true;
}

// ===========================================================================
// SITE CONTENT
// ===========================================================================
export async function getSiteContent(): Promise<SiteContentMap> {
  const defaults = createInitialSeedData().site_content;
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data, error } = await sb.from("site_content").select("content_key, content_value");
    if (error) throw new Error(error.message);
    const merged: SiteContentMap = { ...defaults };
    for (const row of data ?? []) {
      const k = row.content_key as SiteContentKey;
      if (k in merged && row.content_value && typeof row.content_value === "object") {
        (merged as unknown as Record<string, unknown>)[k] = {
          ...(merged[k] as unknown as Record<string, unknown>),
          ...(row.content_value as Record<string, unknown>),
        };
      }
    }
    return merged;
  }

  const store = ensureLocalStore();
  return { ...defaults, ...store.site_content };
}

export async function updateSiteContentKey(
  key: SiteContentKey,
  value: Record<string, unknown>,
): Promise<SiteContentMap[SiteContentKey]> {
  const current = await getSiteContent();
  const merged = {
    ...(current[key] as unknown as Record<string, unknown>),
    ...value,
  };

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { error } = await sb
      .from("site_content")
      .upsert({ content_key: key, content_value: merged }, { onConflict: "content_key" });
    if (error) throw new Error(error.message);
    return merged as unknown as SiteContentMap[SiteContentKey];
  }

  const store = ensureLocalStore();
  (store.site_content as unknown as Record<string, unknown>)[key] = merged;
  writeLocalStore(store);
  return merged as unknown as SiteContentMap[SiteContentKey];
}

// ===========================================================================
// UPLOAD INTENTS & SECURE IMAGE UPLOADS (TDD §7.3 & §7.4)
// ===========================================================================
export async function createCustomerUploadIntent(input: {
  fileName: string;
  contentType: string;
  fileSize: number;
}): Promise<{
  uploadIntentId: string;
  storagePath: string;
  uploadUrl: string;
  uploadMethod: "PUT" | "POST";
  expiresAt: string;
}> {
  const meta = validateUploadMetadata(input.contentType, input.fileSize, CUSTOMER_UPLOAD_MAX_BYTES);
  if (!meta.ok) throw new Error(meta.error);

  const ext = mimeToExtension(meta.mime);
  const id = crypto.randomUUID();
  const datePart = new Date().toISOString().slice(0, 10);
  const storagePath = `incoming/${datePart}/${id}.${ext}`;
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: signed, error: signErr } = await sb.storage
      .from("enquiry-references")
      .createSignedUploadUrl(storagePath);
    if (signErr || !signed) throw new Error(signErr?.message || "Failed to generate signed upload URL.");

    const { error: insErr } = await sb.from("upload_intents").insert({
      id,
      storage_path: storagePath,
      content_type: meta.mime,
      file_size: input.fileSize,
      expires_at: expiresAt,
    });
    if (insErr) throw new Error(insErr.message);

    return {
      uploadIntentId: id,
      storagePath,
      uploadUrl: signed.signedUrl,
      uploadMethod: "PUT",
      expiresAt,
    };
  }

  const store = ensureLocalStore();
  store.upload_intents.push({
    id,
    storage_path: storagePath,
    content_type: meta.mime,
    file_size: input.fileSize,
    expires_at: expiresAt,
    consumed_at: null,
    created_at: new Date().toISOString(),
  });
  writeLocalStore(store);

  return {
    uploadIntentId: id,
    storagePath,
    uploadUrl: `/api/enquiries/upload-intents/${id}`,
    uploadMethod: "PUT",
    expiresAt,
  };
}

export async function saveLocalCustomerUpload(
  intentId: string,
  bytes: Uint8Array,
): Promise<{ ok: true; storagePath: string } | { ok: false; status: number; code: string; message: string }> {
  const store = ensureLocalStore();
  const intent = store.upload_intents.find((u) => u.id === intentId);
  if (!intent) {
    return { ok: false, status: 404, code: "INVALID_UPLOAD_INTENT", message: "Upload intent was not found." };
  }
  if (intent.consumed_at) {
    return { ok: false, status: 409, code: "UPLOAD_INTENT_USED", message: "Upload intent was already consumed." };
  }
  if (new Date(intent.expires_at).getTime() < Date.now()) {
    return { ok: false, status: 410, code: "UPLOAD_INTENT_EXPIRED", message: "Upload permission expired. Please retry." };
  }
  if (bytes.byteLength === 0 || bytes.byteLength > CUSTOMER_UPLOAD_MAX_BYTES) {
    return { ok: false, status: 413, code: "FILE_TOO_LARGE", message: "Reference image must be between 1 byte and 5 MB." };
  }
  const detected = detectImageSignature(bytes);
  if (!detected) {
    return {
      ok: false,
      status: 422,
      code: "INVALID_FILE_SIGNATURE",
      message: "File signature does not match a valid JPG, PNG, or WebP image.",
    };
  }

  const dest = path.join(LOCAL_PRIVATE_UPLOADS, intent.storage_path);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, bytes);
  return { ok: true, storagePath: intent.storage_path };
}

export async function createAdminSignedUpload(input: {
  folder: "categories" | "products" | "services" | "studio" | "gallery" | "banners";
  fileName: string;
  contentType: string;
  fileSize: number;
}): Promise<{
  storagePath: string;
  publicUrl: string;
  uploadUrl: string;
  uploadMethod: "PUT";
}> {
  const meta = validateUploadMetadata(input.contentType, input.fileSize, ADMIN_UPLOAD_MAX_BYTES);
  if (!meta.ok) throw new Error(meta.error);

  const ext = mimeToExtension(meta.mime);
  const fileId = crypto.randomUUID();
  const storagePath = `${input.folder}/${fileId}.${ext}`;

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: signed, error } = await sb.storage.from("public-assets").createSignedUploadUrl(storagePath);
    if (error || !signed) throw new Error(error?.message || "Failed to sign admin upload.");
    return {
      storagePath,
      publicUrl: resolvePublicAssetUrl(storagePath),
      uploadUrl: signed.signedUrl,
      uploadMethod: "PUT",
    };
  }

  return {
    storagePath: `/uploads/${storagePath}`,
    publicUrl: `/uploads/${storagePath}`,
    uploadUrl: `/api/admin/uploads/local?path=${encodeURIComponent(storagePath)}`,
    uploadMethod: "PUT",
  };
}

export function saveLocalAdminPublicUpload(
  relativePath: string,
  bytes: Uint8Array,
): { ok: true; publicUrl: string } | { ok: false; status: number; code: string; message: string } {
  const clean = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!/^(categories|products|services|studio|gallery|banners)\/[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(clean)) {
    return { ok: false, status: 400, code: "INVALID_PATH", message: "Invalid upload destination path." };
  }
  if (bytes.byteLength === 0 || bytes.byteLength > ADMIN_UPLOAD_MAX_BYTES) {
    return { ok: false, status: 413, code: "FILE_TOO_LARGE", message: "Admin image exceeds 8 MB limit." };
  }
  const detected: AllowedImageMime | null = detectImageSignature(bytes);
  if (!detected) {
    return {
      ok: false,
      status: 422,
      code: "INVALID_FILE_SIGNATURE",
      message: "Uploaded file is not a valid JPG, PNG, or WebP image.",
    };
  }
  const dest = path.join(LOCAL_PUBLIC_UPLOADS, clean);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, bytes);
  return { ok: true, publicUrl: `/uploads/${clean}` };
}

export function readLocalPrivateUpload(storagePath: string): { bytes: Buffer; mime: AllowedImageMime } | null {
  const clean = storagePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!/^incoming\/\d{4}-\d{2}-\d{2}\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(clean)) {
    return null;
  }
  const full = path.join(LOCAL_PRIVATE_UPLOADS, clean);
  if (!fs.existsSync(full)) return null;
  const bytes = fs.readFileSync(full);
  const mime = detectImageSignature(bytes);
  if (!mime) return null;
  return { bytes, mime };
}

// ===========================================================================
// ENQUIRIES & TRANSACTIONAL NOTIFICATION OUTBOX (TDD §8.2, §9, §10)
// ===========================================================================
export async function createEnquiryWithOutbox(input: {
  fullName: string;
  phone: string;
  categoryId: string;
  message: string;
  uploadIntentId?: string | null;
}): Promise<
  | { ok: true; enquiry: Enquiry; notification: NotificationOutboxJob }
  | { ok: false; status: number; code: string; message: string; fields?: Record<string, string> }
> {
  const categories = await listCategories(false);
  const category = categories.find((c) => c.id === input.categoryId);
  if (!category) {
    return {
      ok: false,
      status: 422,
      code: "INVALID_CATEGORY",
      message: "Selected product or service category is invalid.",
      fields: { categoryId: "Please select a valid category." },
    };
  }

  let referenceImagePath: string | null = null;

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();

    if (input.uploadIntentId) {
      const { data: intent, error: intentErr } = await sb
        .from("upload_intents")
        .select("*")
        .eq("id", input.uploadIntentId)
        .maybeSingle();

      if (intentErr || !intent) {
        return {
          ok: false,
          status: 422,
          code: "INVALID_UPLOAD_INTENT",
          message: "Reference image upload permission not found.",
        };
      }
      if (intent.consumed_at) {
        return {
          ok: false,
          status: 409,
          code: "UPLOAD_INTENT_USED",
          message: "This reference image upload has already been used.",
        };
      }
      if (new Date(intent.expires_at).getTime() < Date.now()) {
        return {
          ok: false,
          status: 410,
          code: "UPLOAD_INTENT_EXPIRED",
          message: "Reference image upload expired. Please upload the image again.",
        };
      }

      // Download first bytes from private bucket to verify genuine image signature (TDD §7.4)
      const { data: fileBlob, error: dlErr } = await sb.storage
        .from("enquiry-references")
        .download(intent.storage_path);
      if (dlErr || !fileBlob) {
        return {
          ok: false,
          status: 422,
          code: "UPLOAD_NOT_FOUND",
          message: "Reference image upload did not finish. Please re-attach the image.",
        };
      }
      const arrBuf = await fileBlob.arrayBuffer();
      if (arrBuf.byteLength > CUSTOMER_UPLOAD_MAX_BYTES || !detectImageSignature(new Uint8Array(arrBuf))) {
        await sb.storage.from("enquiry-references").remove([intent.storage_path]).catch(() => {});
        return {
          ok: false,
          status: 422,
          code: "INVALID_FILE_SIGNATURE",
          message: "Uploaded reference image failed binary signature validation.",
        };
      }
      referenceImagePath = intent.storage_path;
      await sb
        .from("upload_intents")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", intent.id);
    }

    // Insert enquiry — DB trigger `trg_enquiry_after_insert_outbox` atomically creates outbox row!
    const { data: enquiry, error: enqErr } = await sb
      .from("enquiries")
      .insert({
        full_name: input.fullName,
        phone: input.phone,
        category_id: category.id,
        category_label: category.name,
        message: input.message,
        reference_image_path: referenceImagePath,
        source: "website_enquiry_form",
      })
      .select("*")
      .single();
    if (enqErr || !enquiry) throw new Error(enqErr?.message || "Failed to save enquiry.");

    const { data: outbox } = await sb
      .from("notification_outbox")
      .select("*")
      .eq("enquiry_id", enquiry.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    // Best-effort immediate first attempt; failures NEVER roll back the enquiry (PRD §7.4 & TDD §15)
    let finalOutbox = outbox as NotificationOutboxJob;
    if (finalOutbox) {
      const dispatch = await dispatchWhatsAppNotification(enquiry as Enquiry, 1);
      const { data: updatedJob } = await sb
        .from("notification_outbox")
        .update({
          status: dispatch.nextStatus,
          attempt_count: 1,
          sent_at: dispatch.sent ? new Date().toISOString() : null,
          provider_message_id: dispatch.providerMessageId,
          last_error: dispatch.error,
          next_attempt_at: dispatch.nextAttemptAt,
        })
        .eq("id", finalOutbox.id)
        .select("*")
        .single();
      if (updatedJob) finalOutbox = updatedJob as NotificationOutboxJob;
    }

    return { ok: true, enquiry: enquiry as Enquiry, notification: finalOutbox };
  }

  // Local store transactional save
  const store = ensureLocalStore();
  if (input.uploadIntentId) {
    const intent = store.upload_intents.find((u) => u.id === input.uploadIntentId);
    if (!intent) {
      return { ok: false, status: 422, code: "INVALID_UPLOAD_INTENT", message: "Reference image upload intent not found." };
    }
    if (intent.consumed_at) {
      return { ok: false, status: 409, code: "UPLOAD_INTENT_USED", message: "Upload intent already consumed." };
    }
    if (new Date(intent.expires_at).getTime() < Date.now()) {
      return { ok: false, status: 410, code: "UPLOAD_INTENT_EXPIRED", message: "Upload intent expired. Please re-attach." };
    }
    const localFile = readLocalPrivateUpload(intent.storage_path);
    if (!localFile) {
      return {
        ok: false,
        status: 422,
        code: "UPLOAD_NOT_FOUND",
        message: "Uploaded reference image could not be verified. Please re-upload.",
      };
    }
    intent.consumed_at = new Date().toISOString();
    referenceImagePath = intent.storage_path;
  }

  const now = new Date().toISOString();
  const enquiry: Enquiry = {
    id: crypto.randomUUID(),
    full_name: input.fullName,
    phone: input.phone,
    category_id: category.id,
    category_label: category.name,
    message: input.message,
    reference_image_path: referenceImagePath,
    source: "website_enquiry_form",
    created_at: now,
  };

  const outboxJob: NotificationOutboxJob = {
    id: crypto.randomUUID(),
    enquiry_id: enquiry.id,
    status: "pending",
    attempt_count: 0,
    next_attempt_at: now,
    locked_at: null,
    sent_at: null,
    provider_message_id: null,
    last_error: null,
    created_at: now,
  };

  store.enquiries.unshift(enquiry);
  store.notification_outbox.unshift(outboxJob);
  writeLocalStore(store);

  // Attempt first delivery without ever losing persisted enquiry
  const dispatch = await dispatchWhatsAppNotification(enquiry, 1);
  const storeAfter = ensureLocalStore();
  const jobRef = storeAfter.notification_outbox.find((j) => j.id === outboxJob.id);
  if (jobRef) {
    jobRef.status = dispatch.nextStatus;
    jobRef.attempt_count = 1;
    jobRef.sent_at = dispatch.sent ? new Date().toISOString() : null;
    jobRef.provider_message_id = dispatch.providerMessageId;
    jobRef.last_error = dispatch.error;
    jobRef.next_attempt_at = dispatch.nextAttemptAt;
    writeLocalStore(storeAfter);
  }

  return { ok: true, enquiry, notification: jobRef ?? outboxJob };
}

export async function listEnquiriesForAdmin(): Promise<Enquiry[]> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: enquiries, error } = await sb
      .from("enquiries")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const { data: jobs } = await sb
      .from("notification_outbox")
      .select("*")
      .order("created_at", { ascending: false });

    const jobByEnquiry = new Map<string, NotificationOutboxJob>();
    for (const j of (jobs ?? []) as NotificationOutboxJob[]) {
      if (!jobByEnquiry.has(j.enquiry_id)) jobByEnquiry.set(j.enquiry_id, j);
    }

    const enriched: Enquiry[] = [];
    for (const e of (enquiries ?? []) as Enquiry[]) {
      let signedUrl: string | null = null;
      if (e.reference_image_path) {
        const { data: s } = await sb.storage
          .from("enquiry-references")
          .createSignedUrl(e.reference_image_path, 300);
        signedUrl = s?.signedUrl ?? null;
      }
      enriched.push({
        ...e,
        reference_image_signed_url: signedUrl,
        notification: jobByEnquiry.get(e.id) ?? null,
      });
    }
    return enriched;
  }

  const store = ensureLocalStore();
  const jobByEnquiry = new Map<string, NotificationOutboxJob>();
  for (const j of store.notification_outbox) {
    if (!jobByEnquiry.has(j.enquiry_id)) jobByEnquiry.set(j.enquiry_id, j);
  }
  return store.enquiries.map((e) => ({
    ...e,
    reference_image_signed_url: e.reference_image_path
      ? `/api/admin/uploads/private?path=${encodeURIComponent(e.reference_image_path)}`
      : null,
    notification: jobByEnquiry.get(e.id) ?? null,
  }));
}

export async function getEnquiryByIdForAdmin(id: string): Promise<Enquiry | null> {
  const all = await listEnquiriesForAdmin();
  return all.find((e) => e.id === id) ?? null;
}

export async function deleteEnquiryForAdmin(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data: existing } = await sb
      .from("enquiries")
      .select("id, reference_image_path")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return false;

    const { error } = await sb.from("enquiries").delete().eq("id", id);
    if (error) throw new Error(error.message);

    // Delete private reference file AFTER database record is safely removed (TDD §5.5)
    if (existing.reference_image_path) {
      await sb.storage
        .from("enquiry-references")
        .remove([existing.reference_image_path])
        .catch(() => {});
    }
    return true;
  }

  const store = ensureLocalStore();
  const target = store.enquiries.find((e) => e.id === id);
  if (!target) return false;
  store.enquiries = store.enquiries.filter((e) => e.id !== id);
  store.notification_outbox = store.notification_outbox.filter((j) => j.enquiry_id !== id);
  writeLocalStore(store);

  if (target.reference_image_path) {
    const full = path.join(LOCAL_PRIVATE_UPLOADS, target.reference_image_path);
    try {
      if (fs.existsSync(full)) fs.unlinkSync(full);
    } catch {}
  }
  return true;
}

export async function retryOutboxJobForAdmin(enquiryId: string): Promise<NotificationOutboxJob | null> {
  const enquiry = await getEnquiryByIdForAdmin(enquiryId);
  if (!enquiry || !enquiry.notification) return null;

  const nextAttempt = enquiry.notification.attempt_count + 1;
  const dispatch = await dispatchWhatsAppNotification(enquiry, nextAttempt);

  if (isSupabaseConfigured()) {
    const sb = createSupabaseAdminClient();
    const { data, error } = await sb
      .from("notification_outbox")
      .update({
        status: dispatch.nextStatus,
        attempt_count: nextAttempt,
        sent_at: dispatch.sent ? new Date().toISOString() : null,
        provider_message_id: dispatch.providerMessageId,
        last_error: dispatch.error,
        next_attempt_at: dispatch.nextAttemptAt,
      })
      .eq("id", enquiry.notification.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as NotificationOutboxJob;
  }

  const store = ensureLocalStore();
  const job = store.notification_outbox.find((j) => j.id === enquiry.notification!.id);
  if (!job) return null;
  job.status = dispatch.nextStatus;
  job.attempt_count = nextAttempt;
  job.sent_at = dispatch.sent ? new Date().toISOString() : null;
  job.provider_message_id = dispatch.providerMessageId;
  job.last_error = dispatch.error;
  job.next_attempt_at = dispatch.nextAttemptAt;
  writeLocalStore(store);
  return job;
}
