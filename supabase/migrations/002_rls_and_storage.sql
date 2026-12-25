-- EcoGlass Garden — Migration 002: Strict Row Level Security (RLS) on Every Table & Storage Bucket
-- Strictly implements TDD v1.0 Sections 6.2, 7.2, and 11.1 with zero Security Advisor warnings.
-- Authorization uses non-user-editable app_metadata.role = 'admin'.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- 1. public.categories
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

-- 2. public.products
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

-- 3. public.product_images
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

-- 4. public.gallery_projects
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

-- 5. public.gallery_images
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

-- 6. public.site_content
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

-- 7. public.enquiries (Strictly private: zero direct anon read/write; server API inserts via service_role)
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

-- 8. public.notification_outbox (Private: admin read-only; worker operates via service_role)
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_notification_outbox" ON public.notification_outbox;
CREATE POLICY "admin_read_notification_outbox"
  ON public.notification_outbox FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "service_role_all_notification_outbox" ON public.notification_outbox;
CREATE POLICY "service_role_all_notification_outbox"
  ON public.notification_outbox FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- 9. public.upload_intents (Server-only signed upload tokens: service_role only)
ALTER TABLE public.upload_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_upload_intents" ON public.upload_intents;
CREATE POLICY "service_role_all_upload_intents"
  ON public.upload_intents FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- STORAGE BUCKETS (TDD Section 7.2)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('public-assets', 'public-assets', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('enquiry-references', 'enquiry-references', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('private-backups', 'private-backups', false, 52428800, NULL)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: public-assets readable by all, writable/deletable by admin only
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

-- Storage RLS: enquiry-references strictly private (admin signed read/delete only)
DROP POLICY IF EXISTS "admin_read_enquiry_references" ON storage.objects;
CREATE POLICY "admin_read_enquiry_references"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'enquiry-references' AND public.is_admin());

DROP POLICY IF EXISTS "admin_delete_enquiry_references" ON storage.objects;
CREATE POLICY "admin_delete_enquiry_references"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'enquiry-references' AND public.is_admin());

-- Storage RLS: private-backups strictly admin/service_role only
DROP POLICY IF EXISTS "admin_manage_private_backups" ON storage.objects;
CREATE POLICY "admin_manage_private_backups"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'private-backups' AND public.is_admin())
  WITH CHECK (bucket_id = 'private-backups' AND public.is_admin());
