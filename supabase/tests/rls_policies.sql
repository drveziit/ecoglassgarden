-- EcoGlass Garden — pgTAP Row Level Security (RLS) Test Suite (TDD Section 11.1 & 14.4)
-- Run via `supabase test db` once linked to a Supabase project.

BEGIN;
SELECT plan(8);

-- 1. Confirm RLS is enabled on all core tables
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'enquiries' AND relnamespace = 'public'::regnamespace),
  'RLS enabled on enquiries'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'products' AND relnamespace = 'public'::regnamespace),
  'RLS enabled on products'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'notification_outbox' AND relnamespace = 'public'::regnamespace),
  'RLS enabled on notification_outbox'
);

-- 2. Confirm transactional outbox trigger creates a pending job upon enquiry insert
WITH ins AS (
  INSERT INTO public.enquiries (full_name, phone, category_label, message)
  VALUES ('Test Visitor', '+919876543210', 'Custom Aquariums', 'Testing transactional outbox trigger')
  RETURNING id
)
SELECT is(
  (SELECT count(*)::int FROM public.notification_outbox o JOIN ins ON o.enquiry_id = ins.id WHERE o.status = 'pending'),
  1,
  'Inserting enquiry atomically creates 1 pending notification_outbox record'
);

-- 3. Confirm anonymous visitor CANNOT read enquiries
SET LOCAL ROLE anon;
SELECT is(
  (SELECT count(*)::int FROM public.enquiries),
  0,
  'Anonymous visitor cannot read any customer enquiry records'
);

-- 4. Confirm anonymous visitor CANNOT insert products
SELECT throws_ok(
  $$ INSERT INTO public.products (category_id, name, slug, description)
     VALUES ((SELECT id FROM public.categories LIMIT 1), 'Hack', 'hack-prod', 'Should fail') $$,
  '42501',
  NULL,
  'Anonymous visitor is denied product creation'
);

-- 5. Confirm non-admin authenticated user (even with spoofed user_metadata) CANNOT read enquiries
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","user_metadata":{"role":"admin"},"app_metadata":{}}', true);
SELECT is(
  (SELECT count(*)::int FROM public.enquiries),
  0,
  'Authenticated user with spoofed user_metadata.role cannot read enquiries'
);

-- 6. Confirm true admin (app_metadata.role = admin) CAN read enquiries
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","app_metadata":{"role":"admin"}}', true);
SELECT ok(
  (SELECT count(*)::int FROM public.enquiries) >= 1,
  'Authenticated admin with app_metadata.role=admin can read enquiries'
);

SELECT * FROM finish();
ROLLBACK;
