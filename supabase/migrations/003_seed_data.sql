-- EcoGlass Garden — Migration 003: Initial Seed Data
-- All 9 PRD categories, confirmed authentic aquarium gallery projects, and editable site content.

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

-- Authentic confirmed EcoGlass Garden projects (PRD Section 5.5)
INSERT INTO public.gallery_projects (title, slug, description, is_published, sort_order) VALUES
  (
    'Cylindrical Planted Nano Aquarium',
    'cylindrical-planted-nano-aquarium',
    'A compact cylindrical glass desktop aquarium anchored on a warm carved wooden base, featuring an arching natural driftwood centerpiece, emergent pothos foliage, submerged grassy stem plants, nutrient-rich dark aquasoil and a clip-on full-spectrum LED light.',
    true,
    1
  ),
  (
    'Rectangular Planted Freshwater Aquarium',
    'rectangular-planted-freshwater-aquarium',
    'A vibrant rimless rectangular planted freshwater setup on a solid timber base, showcasing tropical community fish including a blue Betta and schooling danios swimming around lush planted driftwood, river pebbles, fine natural sand substrate and thriving emergent flora.',
    true,
    2
  ),
  (
    'Natural Stone & Driftwood Paludarium Bowl',
    'natural-stone-driftwood-paludarium-bowl',
    'A serene open-top glass paludarium bowl combining layered dark hardscape stone, delicate emergent ferns and pothos, submerged aquatic grasses, natural gravel substrate and a handcrafted natural driftwood lighting stand.',
    true,
    3
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT id, '/images/gallery/cylindrical-nano-studio.jpg', 'Cylindrical planted nano aquarium with arching driftwood, emergent pothos and carved wooden base by EcoGlass Garden', 0
FROM public.gallery_projects WHERE slug = 'cylindrical-planted-nano-aquarium'
ON CONFLICT DO NOTHING;

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT id, '/images/gallery/cylindrical-nano-real.jpg', 'In-studio photograph of cylindrical planted nano aquarium by EcoGlass Garden', 1
FROM public.gallery_projects WHERE slug = 'cylindrical-planted-nano-aquarium'
ON CONFLICT DO NOTHING;

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT id, '/images/gallery/rectangular-planted-studio.jpg', 'Rectangular planted freshwater aquarium with tropical fish, driftwood and aquatic plants by EcoGlass Garden', 0
FROM public.gallery_projects WHERE slug = 'rectangular-planted-freshwater-aquarium'
ON CONFLICT DO NOTHING;

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT id, '/images/gallery/rectangular-planted-real.jpg', 'In-studio photograph of rectangular planted freshwater aquarium by EcoGlass Garden', 1
FROM public.gallery_projects WHERE slug = 'rectangular-planted-freshwater-aquarium'
ON CONFLICT DO NOTHING;

INSERT INTO public.gallery_images (project_id, storage_path, alt_text, sort_order)
SELECT id, '/images/gallery/paludarium-bowl-studio.jpg', 'Open-top glass paludarium bowl with layered stone, ferns and natural driftwood lamp stand by EcoGlass Garden', 0
FROM public.gallery_projects WHERE slug = 'natural-stone-driftwood-paludarium-bowl'
ON CONFLICT DO NOTHING;

-- Authentic Showcase Products (strictly NO price, NO stock, NO availability fields)
INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT
  c.id,
  'Cylindrical Driftwood Nano Ecosystem',
  'cylindrical-driftwood-nano-ecosystem',
  'Handcrafted cylindrical glass desktop planted aquarium pairing cured arching driftwood, emergent pothos roots, submerged foliage and a finished timber base.',
  '["Compact footprint suited for desks, study tables and reception counters","Natural driftwood centerpiece with living emergent and submerged flora","Includes clip-on full-spectrum LED lamp and carved wooden plinth"]'::jsonb,
  '{"Vessel Style":"Clear cylindrical glass","Base Material":"Hand-finished natural wood","Lighting":"Clip-on LED grow arm","Consultation":"Custom sizing & plant pairing via enquiry"}'::jsonb,
  true,
  true
FROM public.categories c WHERE c.slug = 'planted-aquariums'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT
  c.id,
  'Rimless Planted Community Tank',
  'rimless-planted-community-tank',
  'Custom-built rectangular rimless freshwater aquarium designed for serene community fish and thriving natural stem plants over fine sand and river stone hardscape.',
  '["Clear rimless glass construction on a fitted timber display base","Balanced drift-and-plant layout for Betta and schooling tropical fish","Tailored dimensions and lighting discussed during personal consultation"]'::jsonb,
  '{"Tank Type":"Rimless freshwater planted aquarium","Hardscape":"Natural cured driftwood & river pebbles","Lighting":"Curved full-spectrum freshwater LED","Service Area":"Howrah & Kolkata consultation"}'::jsonb,
  true,
  true
FROM public.categories c WHERE c.slug = 'custom-aquariums'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT
  c.id,
  'Open-Top Fern & Stone Paludarium',
  'open-top-fern-stone-paludarium',
  'Bespoke semi-aquatic paludarium arrangement uniting layered dark stone, cascading ferns, emergent pothos and submerged greenery with an organic driftwood lamp stand.',
  '["Dual-zone emergent and underwater botanical composition","Sculpted natural stone mounding with rooted moss and ferns","Custom crafted to complement living rooms and tranquil corners"]'::jsonb,
  '{"Style":"Open-top freshwater paludarium","Flora":"Emergent ferns, pothos & submerged grasses","Hardscape":"Layered dark stone & natural driftwood stand","Quotation":"Confirmed personally on WhatsApp or phone"}'::jsonb,
  true,
  true
FROM public.categories c WHERE c.slug = 'aquascaping'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT
  c.id,
  'Aquarium-Safe Natural Driftwood Pieces',
  'aquarium-safe-natural-driftwood-pieces',
  'Individually selected natural driftwood branches and root formations suited for nano cylinders, planted tanks and sculptural bonsai aquascapes.',
  '["One-of-a-kind organic grain and branching shapes","Ideal for attaching Java fern, Anubias, Bucephalandra and moss","Photographs of current hand-picked pieces shared on WhatsApp"]'::jsonb,
  '{"Material":"Natural aquarium-safe hardwood driftwood","Sizing":"Nano, medium and centerpiece layouts","Selection":"Piece-by-piece consultation on enquiry"}'::jsonb,
  false,
  true
FROM public.categories c WHERE c.slug = 'driftwood'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.products (category_id, name, slug, description, highlights, specifications, is_featured, is_published)
SELECT
  c.id,
  'Curated Freshwater Ornamental Fish',
  'curated-freshwater-ornamental-fish',
  'Vibrant freshwater ornamental fish — from showcase Betta and schooling Zebra/Glo Danios to Golden Butterfly Koi and peaceful planted-tank companions.',
  '["Conditioned freshwater stock matched to your tank size and water parameters","Guidance on peaceful community compatibility before sourcing","Direct discussion on sourcing and care via WhatsApp or phone"]'::jsonb,
  '{"Varieties":"Betta, Danios, Tetras, Rasboras, Koi & exotic species","Habitat":"Planted freshwater tanks & garden ponds","Sourcing":"Confirmed personally upon enquiry"}'::jsonb,
  true,
  true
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

-- Editable website content keys (TDD Section 5.3H)
INSERT INTO public.site_content (content_key, content_value) VALUES
  ('hero', '{
    "eyebrow": "Howrah & Kolkata · Premium Aquatic Studio",
    "headline": "Living Aquatic Ecosystems Crafted in Glass",
    "subheadline": "Ornamental fish, bespoke planted aquariums, natural driftwood hardscape and thoughtful aquascaping — sourced and discussed personally to match your space.",
    "primaryCtaLabel": "Enquire on WhatsApp",
    "secondaryCtaLabel": "Submit Website Enquiry"
  }'::jsonb),
  ('about', '{
    "title": "Crafted Around Living Balance, Not Mass Retail",
    "story": "EcoGlass Garden is a dedicated aquatic studio serving hobbyists, homes and offices across Howrah and Kolkata. Every aquarium, fish pairing and piece of natural driftwood is selected thoughtfully — which is why we work on an order-first enquiry basis, guiding your choices personally before anything is confirmed.",
    "workflowNote": "Discover our collections, explore our real aquarium creations, and reach out via WhatsApp or the enquiry form. We discuss sourcing, custom specifications, quotation and fulfilment personally with you."
  }'::jsonb),
  ('contact', '{
    "businessName": "EcoGlass Garden",
    "location": "Howrah & Kolkata, West Bengal, India",
    "whatsappNumber": "919830085061",
    "phoneDisplay": "+91 98300 85061",
    "hours": "Monday – Sunday · 10:00 AM – 8:00 PM IST",
    "enquiryNote": "Pricing, sourcing, pickup or custom installation arrangements are confirmed individually after an enquiry or phone discussion."
  }'::jsonb),
  ('business_information', '{
    "serviceArea": "Howrah & Kolkata, West Bengal",
    "model": "Order-first enquiry & personal consultation",
    "privacySummary": "We collect your name, phone number, enquiry details and optional reference photograph strictly to discuss your EcoGlass Garden request. Reference photographs are stored privately and never published publicly. You may request deletion of your enquiry information at any time via phone or WhatsApp."
  }'::jsonb),
  ('banners', '{
    "heroBannerPath": "/images/gallery/rectangular-planted-studio.jpg",
    "heroBannerAlt": "Authentic EcoGlass Garden planted freshwater aquarium",
    "announcement": "Serving Howrah & Kolkata · Custom Aquariums, Ornamental Fish & Aquascaping by Personal Consultation"
  }'::jsonb)
ON CONFLICT (content_key) DO NOTHING;
