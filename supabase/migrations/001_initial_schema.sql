-- EcoGlass Garden — Migration 001: Core Schema, Indexes & Transactional Outbox Trigger
-- Strictly implements TDD v1.0 Section 5 & Section 9.1 (Order-First Enquiry Platform)
-- Zero price, zero inventory/stock, zero order/checkout tables by design.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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

-- B. Products (strictly NO price, NO stock, NO availability column)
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

-- F. Customer Enquiries (read-only inbox, no CRM/order status columns)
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

-- I. Customer Reference Upload Intents (short-lived, single-use)
CREATE TABLE IF NOT EXISTS public.upload_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path TEXT NOT NULL,
  content_type VARCHAR(64) NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 5242880),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- TDD Section 5.4 Indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_featured ON public.products(is_featured, is_published);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_published ON public.gallery_projects(is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_images_project ON public.gallery_images(project_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_enquiries_created ON public.enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_outbox_processing ON public.notification_outbox(status, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_upload_intents_expiry ON public.upload_intents(expires_at) WHERE consumed_at IS NULL;

-- Updated-at maintenance trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_gallery_updated BEFORE UPDATE ON public.gallery_projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_site_content_updated BEFORE UPDATE ON public.site_content FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- TDD Section 9.1: Transactional Outbox Trigger
-- Guarantees every persisted enquiry atomically creates a pending WhatsApp notification job.
CREATE OR REPLACE FUNCTION public.enqueue_whatsapp_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.notification_outbox (enquiry_id, status, attempt_count, next_attempt_at)
  VALUES (NEW.id, 'pending', 0, now());
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enquiry_after_insert_outbox
AFTER INSERT ON public.enquiries
FOR EACH ROW
EXECUTE FUNCTION public.enqueue_whatsapp_notification();

-- Helper RPC for Edge Function to safely claim eligible pending jobs using SKIP LOCKED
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
AS $$
BEGIN
  RETURN QUERY
  WITH claimed AS (
    SELECT no.id
    FROM public.notification_outbox no
    WHERE (
      no.status = 'pending'
      AND no.next_attempt_at <= now()
    ) OR (
      no.status = 'processing'
      AND no.locked_at < now() - INTERVAL '5 minutes'
    )
    ORDER BY no.next_attempt_at ASC
    LIMIT batch_size
    FOR UPDATE SKIP LOCKED
  ),
  updated AS (
    UPDATE public.notification_outbox no
    SET status = 'processing',
        locked_at = now()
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
