-- ============================================================================
-- EcoGlass Garden — Complete One-Click Supabase Setup (Schema + Strict RLS on
-- EVERY Table + Storage Buckets + Seed Data)
-- Paste this ENTIRE file into Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe to re-run (100% idempotent, zero Security Advisor warnings).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. CORE TABLES (Order-First Enquiry Platform — Zero Price / Stock / Cart)
-- ============================================================================

-- A. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';

-- B. Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name VARCHAR(180) NOT NULL,
  slug VARCHAR(200) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- C. Product Images
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- D. Authentic Gallery Projects
CREATE TABLE IF NOT EXISTS public.gallery_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(200) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- E. Gallery Images
CREATE TABLE IF NOT EXISTS public.gallery_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.gallery_projects(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- F. Customer Enquiries (Private Admin Inbox)
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  category_label VARCHAR(120) NOT NULL,
  message TEXT NOT NULL,
  reference_image_path TEXT,
  source VARCHAR(40) NOT NULL DEFAULT 'website_enquiry_form',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- G. Transactional WhatsApp Notification Outbox
CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  provider_message_id VARCHAR(180),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- H. Editable Website Content
CREATE TABLE IF NOT EXISTS public.site_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_key VARCHAR(80) NOT NULL UNIQUE,
  content_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- I. Short-Lived Customer Reference Upload Intents
CREATE TABLE IF NOT EXISTS public.upload_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path TEXT NOT NULL,
  content_type VARCHAR(64) NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 5242880),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. INDEXES, FUNCTIONS & TRIGGERS (Pinned search_path = public for security)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_featured ON public.products(is_featured, is_published);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_published ON public.gallery_projects(is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_images_project ON public.gallery_images(project_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_enquiries_created ON public.enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_outbox_processing ON public.notification_outbox(status, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_upload_intents_expiry ON public.upload_intents(expires_at) WHERE consumed_at IS NULL;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_categories_updated ON public.categories;
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated ON public.products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_gallery_updated ON public.gallery_projects;
CREATE TRIGGER trg_gallery_updated BEFORE UPDATE ON public.gallery_projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_site_content_updated ON public.site_content;
CREATE TRIGGER trg_site_content_updated BEFORE UPDATE ON public.site_content FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.enqueue_whatsapp_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notification_outbox (enquiry_id, status, attempt_count, next_attempt_at)
  VALUES (NEW.id, 'pending', 0, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enquiry_after_insert_outbox ON public.enquiries;
CREATE TRIGGER trg_enquiry_after_insert_outbox
AFTER INSERT ON public.enquiries
FOR EACH ROW EXECUTE FUNCTION public.enqueue_whatsapp_notification();

CREATE OR REPLACE FUNCTION public.claim_notification_jobs(batch_size INTEGER DEFAULT 10)
RETURNS TABLE (
  outbox_id UUID,
  enquiry_id UUID,
  attempt_count INTEGER,
  full_name VARCHAR,
  phone VARCHAR,
  category_label VARCHAR,
  message TEXT,
  reference_image_path TEXT,
  enquiry_created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH claimed AS (
    SELECT no.id
    FROM public.notification_outbox no
    WHERE (no.status = 'pending' AND no.next_attempt_at <= now())
       OR (no.status = 'processing' AND no.locked_at < now() - INTERVAL '5 minutes')
    ORDER BY no.next_attempt_at ASC
    LIMIT batch_size
    FOR UPDATE SKIP LOCKED
  ),
  updated AS (
    UPDATE public.notification_outbox no
    SET status = 'processing', locked_at = now()
    FROM claimed
    WHERE no.id = claimed.id
    RETURNING no.id, no.enquiry_id, no.attempt_count
  )
  SELECT
    u.id AS outbox_id,
    e.id AS enquiry_id,
    u.attempt_count,
    e.full_name,
    e.phone,
    e.category_label,
    e.message,
    e.reference_image_path,
    e.created_at AS enquiry_created_at
  FROM updated u
  JOIN public.enquiries e ON e.id = u.enquiry_id;
END;
$$;

-- Restrict RPC execution to service_role only (never callable by anon/authenticated clients)
REVOKE ALL ON FUNCTION public.claim_notification_jobs(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notification_jobs(INTEGER) TO service_role;

-- ============================================================================
-- 3. STRICT ROW LEVEL SECURITY (RLS) ON EVERY SINGLE TABLE (9 of 9)
-- ============================================================================

-- 3.1 public.categories
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_published_categories" ON public.categories;
CREATE POLICY "public_read_published_categories"
  ON public.categories FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "admin_insert_categories" ON public.categories;
CREATE POLICY "admin_insert_categories"
  ON public.categories FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_update_categories" ON public.categories;
CREATE POLICY "admin_update_categories"
  ON public.categories FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_delete_categories" ON public.categories;
CREATE POLICY "admin_delete_categories"
  ON public.categories FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_categories" ON public.categories;
CREATE POLICY "service_role_all_categories"
  ON public.categories FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.2 public.products
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_published_products" ON public.products;
CREATE POLICY "public_read_published_products"
  ON public.products FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "admin_insert_products" ON public.products;
CREATE POLICY "admin_insert_products"
  ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_update_products" ON public.products;
CREATE POLICY "admin_update_products"
  ON public.products FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_delete_products" ON public.products;
CREATE POLICY "admin_delete_products"
  ON public.products FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_products" ON public.products;
CREATE POLICY "service_role_all_products"
  ON public.products FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.3 public.product_images
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_published_product_images" ON public.product_images;
CREATE POLICY "public_read_published_product_images"
  ON public.product_images FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND p.is_published = true
    )
  );

DROP POLICY IF EXISTS "admin_manage_product_images_insert" ON public.product_images;
CREATE POLICY "admin_manage_product_images_insert"
  ON public.product_images FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_manage_product_images_update" ON public.product_images;
CREATE POLICY "admin_manage_product_images_update"
  ON public.product_images FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_manage_product_images_delete" ON public.product_images;
CREATE POLICY "admin_manage_product_images_delete"
  ON public.product_images FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_product_images" ON public.product_images;
CREATE POLICY "service_role_all_product_images"
  ON public.product_images FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.4 public.gallery_projects
ALTER TABLE public.gallery_projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_published_gallery" ON public.gallery_projects;
CREATE POLICY "public_read_published_gallery"
  ON public.gallery_projects FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "admin_insert_gallery" ON public.gallery_projects;
CREATE POLICY "admin_insert_gallery"
  ON public.gallery_projects FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_update_gallery" ON public.gallery_projects;
CREATE POLICY "admin_update_gallery"
  ON public.gallery_projects FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_delete_gallery" ON public.gallery_projects;
CREATE POLICY "admin_delete_gallery"
  ON public.gallery_projects FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_gallery" ON public.gallery_projects;
CREATE POLICY "service_role_all_gallery"
  ON public.gallery_projects FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.5 public.gallery_images
ALTER TABLE public.gallery_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_published_gallery_images" ON public.gallery_images;
CREATE POLICY "public_read_published_gallery_images"
  ON public.gallery_images FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.gallery_projects gp
      WHERE gp.id = gallery_images.project_id AND gp.is_published = true
    )
  );

DROP POLICY IF EXISTS "admin_manage_gallery_images_insert" ON public.gallery_images;
CREATE POLICY "admin_manage_gallery_images_insert"
  ON public.gallery_images FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_manage_gallery_images_update" ON public.gallery_images;
CREATE POLICY "admin_manage_gallery_images_update"
  ON public.gallery_images FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_manage_gallery_images_delete" ON public.gallery_images;
CREATE POLICY "admin_manage_gallery_images_delete"
  ON public.gallery_images FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_gallery_images" ON public.gallery_images;
CREATE POLICY "service_role_all_gallery_images"
  ON public.gallery_images FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.6 public.site_content
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_site_content" ON public.site_content;
CREATE POLICY "public_read_site_content"
  ON public.site_content FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "admin_insert_site_content" ON public.site_content;
CREATE POLICY "admin_insert_site_content"
  ON public.site_content FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_update_site_content" ON public.site_content;
CREATE POLICY "admin_update_site_content"
  ON public.site_content FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_delete_site_content" ON public.site_content;
CREATE POLICY "admin_delete_site_content"
  ON public.site_content FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_site_content" ON public.site_content;
CREATE POLICY "service_role_all_site_content"
  ON public.site_content FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.7 public.enquiries (Strictly private: NEVER readable/writable directly by anon; server API inserts via service_role)
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_enquiries" ON public.enquiries;
CREATE POLICY "admin_read_enquiries"
  ON public.enquiries FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "admin_delete_enquiries" ON public.enquiries;
CREATE POLICY "admin_delete_enquiries"
  ON public.enquiries FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_enquiries" ON public.enquiries;
CREATE POLICY "service_role_all_enquiries"
  ON public.enquiries FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.8 public.notification_outbox (Private: admin read-only visibility; worker operates via service_role)
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_notification_outbox" ON public.notification_outbox;
CREATE POLICY "admin_read_notification_outbox"
  ON public.notification_outbox FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_notification_outbox" ON public.notification_outbox;
CREATE POLICY "service_role_all_notification_outbox"
  ON public.notification_outbox FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 3.9 public.upload_intents (Server-only signed upload tokens: strictly service_role only)
ALTER TABLE public.upload_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_upload_intents" ON public.upload_intents;
CREATE POLICY "service_role_all_upload_intents"
  ON public.upload_intents FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- ============================================================================
-- 4. STORAGE BUCKETS & STORAGE RLS POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('public-assets', 'public-assets', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('enquiry-references', 'enquiry-references', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('private-backups', 'private-backups', false, 52428800, NULL)
ON CONFLICT (id) DO NOTHING;

-- public-assets: readable by all, writable/deletable by admin only
DROP POLICY IF EXISTS "public_read_public_assets" ON storage.objects;
CREATE POLICY "public_read_public_assets"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'public-assets');

DROP POLICY IF EXISTS "admin_write_public_assets" ON storage.objects;
CREATE POLICY "admin_write_public_assets"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'public-assets' AND public.is_admin());

DROP POLICY IF EXISTS "admin_update_public_assets" ON storage.objects;
CREATE POLICY "admin_update_public_assets"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'public-assets' AND public.is_admin());

DROP POLICY IF EXISTS "admin_delete_public_assets" ON storage.objects;
CREATE POLICY "admin_delete_public_assets"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'public-assets' AND public.is_admin());

-- enquiry-references: strictly private (admin signed read/delete only; customer uploads via server signed URL)
DROP POLICY IF EXISTS "admin_read_enquiry_references" ON storage.objects;
CREATE POLICY "admin_read_enquiry_references"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'enquiry-references' AND public.is_admin());

DROP POLICY IF EXISTS "admin_delete_enquiry_references" ON storage.objects;
CREATE POLICY "admin_delete_enquiry_references"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'enquiry-references' AND public.is_admin());

-- private-backups: strictly admin/service_role only
DROP POLICY IF EXISTS "admin_manage_private_backups" ON storage.objects;
CREATE POLICY "admin_manage_private_backups"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'private-backups' AND public.is_admin())
  WITH CHECK (bucket_id = 'private-backups' AND public.is_admin());

-- ============================================================================
-- 5. SEED DATA (9 Categories, 5 Signature Products, 3 Gallery Projects, 5 Content Keys)
-- ============================================================================

INSERT INTO public.categories (name, slug, description, sort_order, is_published) VALUES
  ('Ornamental Fish', 'ornamental-fish', 'Healthy freshwater and exotic ornamental fish sourced and conditioned for vibrant planted and community aquariums.', 1, true),
  ('Custom Aquariums', 'custom-aquariums', 'Bespoke rimless glass tanks and cylindrical desktop ecosystems crafted to your exact dimensions and interior space.', 2, true),
  ('Planted Aquariums', 'planted-aquariums', 'Balanced natural planted aquarium arrangements pairing live flora, fertile substrates and peaceful freshwater life.', 3, true),
  ('Driftwood', 'driftwood', 'Hand-selected aquarium-safe natural driftwood pieces cured for sculpted focal layouts and epiphytic plant growth.', 4, true),
  ('Hardscape', 'hardscape', 'Natural rocks, stones, bonsai driftwood structures and organic compositions for authentic underwater landscapes.', 5, true),
  ('Aquatic Plants', 'aquatic-plants', 'Lush submerged stems, carpets, mosses and emergent botanical plants grown for clean, thriving tanks.', 6, true),
  ('Accessories', 'accessories', 'Curated aquascaping tools, wooden display bases, substrates and everyday aquarium care essentials.', 7, true),
  ('Equipment', 'equipment', 'Quiet filtration systems, full-spectrum plant lighting, pumps and reliable freshwater hardware.', 8, true),
  ('Aquascaping', 'aquascaping', 'End-to-end aquarium design, layout composition and custom arrangement consultations across Howrah and Kolkata.', 9, true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.gallery_projects (title, slug, description, is_published, sort_order) VALUES
  ('Cylindrical Planted Nano Aquarium', 'cylindrical-planted-nano-aquarium', 'A compact cylindrical glass desktop aquarium anchored on a warm carved wooden base, featuring an arching natural driftwood centerpiece, emergent pothos foliage, submerged grassy stem plants, nutrient-rich dark aquasoil and a clip-on full-spectrum LED light.', true, 1),
  ('Rectangular Planted Freshwater Aquarium', 'rectangular-planted-freshwater-aquarium', 'A vibrant rimless rectangular planted freshwater setup on a solid timber base, showcasing tropical community fish including a blue Betta and schooling danios swimming around lush planted driftwood, river pebbles, fine natural sand substrate and thriving emergent flora.', true, 2),
  ('Natural Stone & Driftwood Paludarium Bowl', 'natural-stone-driftwood-paludarium-bowl', 'A serene open-top glass paludarium bowl combining layered dark hardscape stone, delicate emergent ferns and pothos, submerged aquatic grasses, natural gravel substrate and a handcrafted natural driftwood lighting stand.', true, 3)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT gp.id, '/images/gallery/cylindrical-nano-studio.jpg', 'Cylindrical planted nano aquarium with arching driftwood, emergent pothos and carved wooden base by EcoGlass Garden', 0
FROM public.gallery_projects gp WHERE gp.slug = 'cylindrical-planted-nano-aquarium'
AND NOT EXISTS (SELECT 1 FROM public.gallery_images gi WHERE gi.project_id = gp.id AND gi.sort_order = 0);

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT gp.id, '/images/gallery/cylindrical-nano-real.jpg', 'In-studio photograph of cylindrical planted nano aquarium by EcoGlass Garden', 1
FROM public.gallery_projects gp WHERE gp.slug = 'cylindrical-planted-nano-aquarium'
AND NOT EXISTS (SELECT 1 FROM public.gallery_images gi WHERE gi.project_id = gp.id AND gi.sort_order = 1);

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT gp.id, '/images/gallery/rectangular-planted-studio.jpg', 'Rectangular planted freshwater aquarium with tropical fish, driftwood and aquatic plants by EcoGlass Garden', 0
FROM public.gallery_projects gp WHERE gp.slug = 'rectangular-planted-freshwater-aquarium'
AND NOT EXISTS (SELECT 1 FROM public.gallery_images gi WHERE gi.project_id = gp.id AND gi.sort_order = 0);

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT gp.id, '/images/gallery/rectangular-planted-real.jpg', 'In-studio photograph of rectangular planted freshwater aquarium by EcoGlass Garden', 1
FROM public.gallery_projects gp WHERE gp.slug = 'rectangular-planted-freshwater-aquarium'
AND NOT EXISTS (SELECT 1 FROM public.gallery_images gi WHERE gi.project_id = gp.id AND gi.sort_order = 1);

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT gp.id, '/images/gallery/paludarium-bowl-studio.jpg', 'Open-top glass paludarium bowl with layered stone, ferns and natural driftwood lamp stand by EcoGlass Garden', 0
FROM public.gallery_projects gp WHERE gp.slug = 'natural-stone-driftwood-paludarium-bowl'
AND NOT EXISTS (SELECT 1 FROM public.gallery_images gi WHERE gi.project_id = gp.id AND gi.sort_order = 0);

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT c.id, 'Cylindrical Driftwood Nano Ecosystem', 'cylindrical-driftwood-nano-ecosystem',
  'Handcrafted cylindrical glass desktop planted aquarium pairing cured arching driftwood, emergent pothos roots, submerged foliage and a finished timber base.',
  '["Compact footprint suited for desks, study tables and reception counters","Natural driftwood centerpiece with living emergent and submerged flora","Includes clip-on full-spectrum LED lamp and carved wooden plinth"]'::jsonb,
  '{"Vessel Style":"Clear cylindrical glass","Base Material":"Hand-finished natural wood","Lighting":"Clip-on LED grow arm","Consultation":"Custom sizing & plant pairing via enquiry"}'::jsonb,
  true, true
FROM public.categories c WHERE c.slug = 'planted-aquariums'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT c.id, 'Rimless Planted Community Tank', 'rimless-planted-community-tank',
  'Custom-built rectangular rimless freshwater aquarium designed for serene community fish and thriving natural stem plants over fine sand and river stone hardscape.',
  '["Clear rimless glass construction on a fitted timber display base","Balanced drift-and-plant layout for Betta and schooling tropical fish","Tailored dimensions and lighting discussed during personal consultation"]'::jsonb,
  '{"Tank Type":"Rimless freshwater planted aquarium","Hardscape":"Natural cured driftwood & river pebbles","Lighting":"Curved full-spectrum freshwater LED","Service Area":"Howrah & Kolkata consultation"}'::jsonb,
  true, true
FROM public.categories c WHERE c.slug = 'custom-aquariums'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT c.id, 'Open-Top Fern & Stone Paludarium', 'open-top-fern-stone-paludarium',
  'Bespoke semi-aquatic paludarium arrangement uniting layered dark stone, cascading ferns, emergent pothos and submerged greenery with an organic driftwood lamp stand.',
  '["Dual-zone emergent and underwater botanical composition","Sculpted natural stone mounding with rooted moss and ferns","Custom crafted to complement living rooms and tranquil corners"]'::jsonb,
  '{"Style":"Open-top freshwater paludarium","Flora":"Emergent ferns, pothos & submerged grasses","Hardscape":"Layered dark stone & natural driftwood stand","Quotation":"Confirmed personally on WhatsApp or phone"}'::jsonb,
  true, true
FROM public.categories c WHERE c.slug = 'aquascaping'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT c.id, 'Aquarium-Safe Natural Driftwood Pieces', 'aquarium-safe-natural-driftwood-pieces',
  'Individually selected natural driftwood branches and root formations suited for nano cylinders, planted tanks and sculptural bonsai aquascapes.',
  '["One-of-a-kind organic grain and branching shapes","Ideal for attaching Java fern, Anubias, Bucephalandra and moss","Photographs of current hand-picked pieces shared on WhatsApp"]'::jsonb,
  '{"Material":"Natural aquarium-safe hardwood driftwood","Sizing":"Nano, medium and centerpiece layouts","Selection":"Piece-by-piece consultation on enquiry"}'::jsonb,
  false, true
FROM public.categories c WHERE c.slug = 'driftwood'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT c.id, 'Curated Freshwater Ornamental Fish', 'curated-freshwater-ornamental-fish',
  'Vibrant freshwater ornamental fish — from showcase Betta and schooling Zebra/Glo Danios to Golden Butterfly Koi and peaceful planted-tank companions.',
  '["Conditioned freshwater stock matched to your tank size and water parameters","Guidance on peaceful community compatibility before sourcing","Direct discussion on sourcing and care via WhatsApp or phone"]'::jsonb,
  '{"Varieties":"Betta, Danios, Tetras, Rasboras, Koi & exotic species","Habitat":"Planted freshwater tanks & garden ponds","Sourcing":"Confirmed personally upon enquiry"}'::jsonb,
  true, true
FROM public.categories c WHERE c.slug = 'ornamental-fish'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.product_images (product_id, storage_path, alt_text, sort_order)
SELECT p.id, '/images/gallery/cylindrical-nano-studio.jpg', 'Cylindrical Driftwood Nano Ecosystem aquarium', 0
FROM public.products p WHERE p.slug = 'cylindrical-driftwood-nano-ecosystem'
AND NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id);

INSERT INTO public.product_images (product_id, storage_path, alt_text, sort_order)
SELECT p.id, '/images/gallery/rectangular-planted-studio.jpg', 'Rimless Planted Community Tank with tropical fish', 0
FROM public.products p WHERE p.slug = 'rimless-planted-community-tank'
AND NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id);

INSERT INTO public.product_images (product_id, storage_path, alt_text, sort_order)
SELECT p.id, '/images/gallery/paludarium-bowl-studio.jpg', 'Open-Top Fern and Stone Paludarium bowl', 0
FROM public.products p WHERE p.slug = 'open-top-fern-stone-paludarium'
AND NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id);

INSERT INTO public.product_images (product_id, storage_path, alt_text, sort_order)
SELECT p.id, '/images/gallery/cylindrical-nano-real.jpg', 'Natural driftwood focal piece inside planted nano aquarium', 0
FROM public.products p WHERE p.slug = 'aquarium-safe-natural-driftwood-pieces'
AND NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id);

INSERT INTO public.product_images (product_id, storage_path, alt_text, sort_order)
SELECT p.id, '/images/gallery/rectangular-planted-real.jpg', 'Freshwater ornamental Betta and tropical schooling fish', 0
FROM public.products p WHERE p.slug = 'curated-freshwater-ornamental-fish'
AND NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id);

INSERT INTO public.site_content (content_key, content_value) VALUES
  ('hero', '{"eyebrow":"Howrah & Kolkata · Premium Aquatic Studio","bio":"Living aquatic ecosystems crafted in glass. Ornamental fish, bespoke planted aquariums, natural driftwood, and aquascaping — personally curated in Howrah & Kolkata.","headline":"Living Aquatic Ecosystems Crafted in Glass","subheadline":"Ornamental fish, bespoke planted aquariums, natural driftwood hardscape and thoughtful aquascaping — sourced and discussed personally to match your space.","primaryCtaLabel":"Enquire on WhatsApp","secondaryCtaLabel":"Submit Website Enquiry"}'::jsonb),
  ('showcase', '{"eyebrow":"Product Showcase · Howrah & Kolkata","heading":"Crafted Living\nWorks in Glass","leadParagraph":"Every bespoke aquarium, sculpted driftwood centerpiece, and open-top fern paludarium at EcoGlass Garden is composed by hand as a living piece of interior architecture — never pulled off a mass-retail shelf.","bodyParagraph":"From intimate cylindrical desktop nano ecosystems and mossy stone paludarium bowls to custom rimless planted community tanks teeming with ornamental fish, each creation is tailored to your room''s light, proportions, and calm daily rhythm. Drag or click any work on the spiral to explore details — availability, sizing, and quotations are shared personally on WhatsApp or phone."}'::jsonb),
  ('services', '{"items":[{"index":"01","title":"Custom Aquariums","tag":"Bespoke Rimless & Nano Builds","description":"Tailored rimless glass tanks and cylindrical desktop ecosystems matched to your room proportions, natural light, and daily calm.","image":"/images/showcase/rectangular-interior.jpg","categorySlug":"custom-aquariums"},{"index":"02","title":"Natural Aquascaping","tag":"Driftwood & Hardscape Layouts","description":"Organic underwater landscapes sculpted with cured natural driftwood, layered Seiryu & Dragon stone, and living emerald moss.","image":"/images/collections/aquascaping.jpg","categorySlug":"aquascaping"},{"index":"03","title":"Planted Ecosystems","tag":"Paludariums & Live Flora","description":"Open-top fern paludariums and lush planted tanks balancing emergent foliage, fertile aquasoils, and thriving submerged stems.","image":"/images/showcase/paludarium-interior.jpg","categorySlug":"planted-aquariums"},{"index":"04","title":"Ornamental Fish","tag":"Sourcing & Compatibility","description":"Personal guidance on peaceful freshwater species pairings, water conditioning, and responsibly sourced ornamental fish.","image":"/images/collections/ornamental-fish.jpg","categorySlug":"ornamental-fish"},{"index":"05","title":"Setup & Lighting","tag":"Filtration, LED & Care","description":"Curated quiet filtration, full-spectrum plant LEDs, glass lily pipes, substrates, and ongoing aquascaping care guidance.","image":"/images/collections/equipment.jpg","categorySlug":"equipment"}]}'::jsonb),
  ('about', '{"title":"Crafted Around Living Balance, Not Mass Retail","story":"EcoGlass Garden is a dedicated aquatic studio serving hobbyists, homes and offices across Howrah and Kolkata. Every aquarium, fish pairing and piece of natural driftwood is selected thoughtfully — which is why we work on an order-first enquiry basis, guiding your choices personally before anything is confirmed.","workflowNote":"Discover our collections, explore our real aquarium creations, and reach out via WhatsApp or the enquiry form. We discuss sourcing, custom specifications, quotation and fulfilment personally with you."}'::jsonb),
  ('contact', '{"businessName":"EcoGlass Garden","location":"Howrah & Kolkata, West Bengal, India","whatsappNumber":"919830085061","phoneDisplay":"+91 98300 85061","hours":"Monday – Sunday · 10:00 AM – 8:00 PM IST","enquiryNote":"Pricing, sourcing, pickup or custom installation arrangements are confirmed individually after an enquiry or phone discussion.","studioPhotoPath":"/images/showcase/studio-trio.jpg","studioPhotoCaption":"Built to order — no mass-retail stock"}'::jsonb),
  ('business_information', '{"serviceArea":"Howrah & Kolkata, West Bengal","model":"Order-first enquiry & personal consultation","privacySummary":"We collect your name, phone number, enquiry details and optional reference photograph strictly to discuss your EcoGlass Garden request. Reference photographs are stored privately and never published publicly. You may request deletion of your enquiry information at any time via phone or WhatsApp."}'::jsonb),
  ('banners', '{"heroBannerPath":"/images/gallery/rectangular-planted-studio.jpg","heroBannerAlt":"Authentic EcoGlass Garden planted freshwater aquarium","announcement":"Serving Howrah & Kolkata · Custom Aquariums, Ornamental Fish & Aquascaping by Personal Consultation"}'::jsonb)
ON CONFLICT (content_key) DO NOTHING;

-- Immediately reload PostgREST schema cache so API queries see all new tables
NOTIFY pgrst, 'reload schema';
