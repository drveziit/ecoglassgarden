import type {
  Category,
  Enquiry,
  GalleryProject,
  NotificationOutboxJob,
  Product,
  SiteContentMap,
  UploadIntent,
} from "./types";

export interface LocalStoreData {
  categories: Category[];
  products: Product[];
  gallery_projects: GalleryProject[];
  enquiries: Enquiry[];
  notification_outbox: NotificationOutboxJob[];
  site_content: SiteContentMap;
  upload_intents: UploadIntent[];
}

const NOW = "2026-12-24T10:00:00.000Z";

export function createInitialSeedData(): LocalStoreData {
  const categories: Category[] = [
    {
      id: "cat-ornamental-fish",
      name: "Ornamental Fish",
      slug: "ornamental-fish",
      description:
        "Healthy freshwater and exotic ornamental fish sourced and conditioned for vibrant planted and community aquariums.",
      sort_order: 1,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-custom-aquariums",
      name: "Custom Aquariums",
      slug: "custom-aquariums",
      description:
        "Bespoke rimless glass tanks and cylindrical desktop ecosystems crafted to your exact dimensions and interior space.",
      sort_order: 2,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-planted-aquariums",
      name: "Planted Aquariums",
      slug: "planted-aquariums",
      description:
        "Balanced natural planted aquarium arrangements pairing live flora, fertile substrates and peaceful freshwater life.",
      sort_order: 3,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-driftwood",
      name: "Driftwood",
      slug: "driftwood",
      description:
        "Hand-selected aquarium-safe natural driftwood pieces cured for sculpted focal layouts and epiphytic plant growth.",
      sort_order: 4,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-hardscape",
      name: "Hardscape",
      slug: "hardscape",
      description:
        "Natural rocks, stones, bonsai driftwood structures and organic compositions for authentic underwater landscapes.",
      sort_order: 5,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-aquatic-plants",
      name: "Aquatic Plants",
      slug: "aquatic-plants",
      description:
        "Lush submerged stems, carpets, mosses and emergent botanical plants grown for clean, thriving tanks.",
      sort_order: 6,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-accessories",
      name: "Accessories",
      slug: "accessories",
      description:
        "Curated aquascaping tools, wooden display bases, substrates and everyday aquarium care essentials.",
      sort_order: 7,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-equipment",
      name: "Equipment",
      slug: "equipment",
      description:
        "Quiet filtration systems, full-spectrum plant lighting, pumps and reliable freshwater hardware.",
      sort_order: 8,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "cat-aquascaping",
      name: "Aquascaping",
      slug: "aquascaping",
      description:
        "End-to-end aquarium design, layout composition and custom arrangement consultations across Howrah and Kolkata.",
      sort_order: 9,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
    },
  ];

  // Authentic EcoGlass Garden projects ONLY (PRD §5.5 — never stock or fabricated creations)
  const gallery_projects: GalleryProject[] = [
    {
      id: "gal-cylindrical-nano",
      title: "Cylindrical Planted Nano Aquarium",
      slug: "cylindrical-planted-nano-aquarium",
      description:
        "A compact cylindrical glass desktop aquarium anchored on a warm carved wooden base, featuring an arching natural driftwood centerpiece, emergent pothos foliage, submerged grassy stem plants, dark aquasoil and a clip-on LED grow light.",
      is_published: true,
      sort_order: 1,
      images: [
        {
          id: "gimg-1",
          project_id: "gal-cylindrical-nano",
          storage_path: "/images/gallery/cylindrical-nano-studio.jpg",
          alt_text:
            "Cylindrical planted nano aquarium with arching driftwood, emergent plants and wooden base by EcoGlass Garden",
          sort_order: 0,
          created_at: NOW,
        },
        {
          id: "gimg-2",
          project_id: "gal-cylindrical-nano",
          storage_path: "/images/gallery/cylindrical-nano-real.jpg",
          alt_text:
            "Studio photograph of EcoGlass Garden cylindrical planted nano aquarium on wooden table",
          sort_order: 1,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "gal-rectangular-planted",
      title: "Rectangular Planted Freshwater Aquarium",
      slug: "rectangular-planted-freshwater-aquarium",
      description:
        "A rimless rectangular planted freshwater setup resting on a solid timber base, showcasing tropical community fish including a blue Betta and schooling danios around planted natural driftwood, smooth river pebbles, natural sand substrate and thriving emergent foliage.",
      is_published: true,
      sort_order: 2,
      images: [
        {
          id: "gimg-3",
          project_id: "gal-rectangular-planted",
          storage_path: "/images/gallery/rectangular-planted-studio.jpg",
          alt_text:
            "Rectangular planted freshwater aquarium with tropical fish, driftwood, substrate and aquatic plants by EcoGlass Garden",
          sort_order: 0,
          created_at: NOW,
        },
        {
          id: "gimg-4",
          project_id: "gal-rectangular-planted",
          storage_path: "/images/gallery/rectangular-planted-real.jpg",
          alt_text:
            "In-studio view of EcoGlass Garden rectangular planted freshwater aquarium",
          sort_order: 1,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "gal-paludarium-bowl",
      title: "Natural Stone & Driftwood Paludarium Bowl",
      slug: "natural-stone-driftwood-paludarium-bowl",
      description:
        "An open-top cylindrical glass paludarium combining layered dark hardscape stone, emergent ferns and pothos vines, submerged grassy plants, natural river gravel and a bespoke driftwood lighting stand.",
      is_published: true,
      sort_order: 3,
      images: [
        {
          id: "gimg-5",
          project_id: "gal-paludarium-bowl",
          storage_path: "/images/gallery/paludarium-bowl-studio.jpg",
          alt_text:
            "Open-top glass paludarium bowl with natural stone, ferns and driftwood lamp stand by EcoGlass Garden",
          sort_order: 0,
          created_at: NOW,
        },
        {
          id: "gimg-6",
          project_id: "gal-paludarium-bowl",
          storage_path: "/images/gallery/paludarium-bowl-real.jpg",
          alt_text:
            "In-home view of EcoGlass Garden paludarium bowl with natural driftwood lamp",
          sort_order: 1,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
  ];

  // Initial showcase products (strictly NO price, NO stock, NO availability fields)
  const products: Product[] = [
    {
      id: "prod-cylindrical-desktop",
      category_id: "cat-planted-aquariums",
      name: "Cylindrical Driftwood Nano Ecosystem",
      slug: "cylindrical-driftwood-nano-ecosystem",
      description:
        "Handcrafted cylindrical glass desktop planted aquarium pairing cured arching driftwood, emergent pothos roots, submerged foliage and a finished timber base.",
      highlights: [
        "Compact footprint suited for desks, study tables and reception counters",
        "Natural driftwood centerpiece with living emergent and submerged flora",
        "Includes clip-on full-spectrum LED lamp and carved wooden plinth",
      ],
      specifications: {
        "Vessel Style": "Clear cylindrical glass",
        "Base Material": "Hand-finished natural wood",
        "Lighting": "Clip-on LED grow arm",
        "Consultation": "Custom sizing & plant pairing via enquiry",
      },
      is_featured: true,
      is_published: true,
      images: [
        {
          id: "pimg-1",
          product_id: "prod-cylindrical-desktop",
          storage_path: "/images/gallery/cylindrical-nano-studio.jpg",
          alt_text: "Cylindrical Driftwood Nano Ecosystem aquarium",
          sort_order: 0,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "prod-rimless-community",
      category_id: "cat-custom-aquariums",
      name: "Rimless Planted Community Tank",
      slug: "rimless-planted-community-tank",
      description:
        "Custom-built rectangular rimless freshwater aquarium designed for serene community fish and thriving natural stem plants over fine sand and river stone hardscape.",
      highlights: [
        "Clear rimless glass construction on a fitted timber display base",
        "Balanced drift-and-plant layout for Betta and schooling tropical fish",
        "Tailored dimensions and lighting discussed during personal consultation",
      ],
      specifications: {
        "Tank Type": "Rimless freshwater planted aquarium",
        "Hardscape": "Natural cured driftwood & river pebbles",
        "Lighting": "Curved full-spectrum freshwater LED",
        "Service Area": "Howrah & Kolkata consultation",
      },
      is_featured: true,
      is_published: true,
      images: [
        {
          id: "pimg-2",
          product_id: "prod-rimless-community",
          storage_path: "/images/gallery/rectangular-planted-studio.jpg",
          alt_text: "Rimless Planted Community Tank with tropical fish",
          sort_order: 0,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "prod-paludarium-arrangement",
      category_id: "cat-aquascaping",
      name: "Open-Top Fern & Stone Paludarium",
      slug: "open-top-fern-stone-paludarium",
      description:
        "Bespoke semi-aquatic paludarium arrangement uniting layered dark stone, cascading ferns, emergent pothos and submerged greenery with an organic driftwood lamp stand.",
      highlights: [
        "Dual-zone emergent and underwater botanical composition",
        "Sculpted natural stone mounding with rooted moss and ferns",
        "Custom crafted to complement living rooms and tranquil corners",
      ],
      specifications: {
        "Style": "Open-top freshwater paludarium",
        "Flora": "Emergent ferns, pothos & submerged grasses",
        "Hardscape": "Layered dark stone & natural driftwood stand",
        "Quotation": "Confirmed personally on WhatsApp or phone",
      },
      is_featured: true,
      is_published: true,
      images: [
        {
          id: "pimg-3",
          product_id: "prod-paludarium-arrangement",
          storage_path: "/images/gallery/paludarium-bowl-studio.jpg",
          alt_text: "Open-Top Fern and Stone Paludarium bowl",
          sort_order: 0,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "prod-driftwood-collection",
      category_id: "cat-driftwood",
      name: "Aquarium-Safe Natural Driftwood Pieces",
      slug: "aquarium-safe-natural-driftwood-pieces",
      description:
        "Individually selected natural driftwood branches and root formations suited for nano cylinders, planted tanks and sculptural bonsai aquascapes.",
      highlights: [
        "One-of-a-kind organic grain and branching shapes",
        "Ideal for attaching Java fern, Anubias, Bucephalandra and moss",
        "Photographs of current hand-picked pieces shared on WhatsApp",
      ],
      specifications: {
        "Material": "Natural aquarium-safe hardwood driftwood",
        "Sizing": "Nano, medium and centerpiece layouts",
        "Selection": "Piece-by-piece consultation on enquiry",
      },
      is_featured: false,
      is_published: true,
      images: [
        {
          id: "pimg-4",
          product_id: "prod-driftwood-collection",
          storage_path: "/images/gallery/cylindrical-nano-real.jpg",
          alt_text: "Natural driftwood focal piece inside planted nano aquarium",
          sort_order: 0,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: "prod-ornamental-fish",
      category_id: "cat-ornamental-fish",
      name: "Curated Freshwater Ornamental Fish",
      slug: "curated-freshwater-ornamental-fish",
      description:
        "Vibrant freshwater ornamental fish — from showcase Betta and schooling Zebra/Glo Danios to Golden Butterfly Koi and peaceful planted-tank companions.",
      highlights: [
        "Conditioned freshwater stock matched to your tank size and water parameters",
        "Guidance on peaceful community compatibility before sourcing",
        "Direct discussion on sourcing and care via WhatsApp or phone",
      ],
      specifications: {
        "Varieties": "Betta, Danios, Tetras, Rasboras, Koi & exotic species",
        "Habitat": "Planted freshwater tanks & garden ponds",
        "Sourcing": "Confirmed personally upon enquiry",
      },
      is_featured: true,
      is_published: true,
      images: [
        {
          id: "pimg-5",
          product_id: "prod-ornamental-fish",
          storage_path: "/images/gallery/rectangular-planted-real.jpg",
          alt_text: "Freshwater ornamental Betta and tropical schooling fish",
          sort_order: 0,
          created_at: NOW,
        },
      ],
      created_at: NOW,
      updated_at: NOW,
    },
  ];

  const site_content: SiteContentMap = {
    hero: {
      eyebrow: "Howrah & Kolkata · Premium Aquatic Studio",
      bio: "Living aquatic ecosystems crafted in glass. Ornamental fish, bespoke planted aquariums, natural driftwood, and aquascaping — personally curated in Howrah & Kolkata.",
      headline: "Living Aquatic Ecosystems Crafted in Glass",
      subheadline:
        "Ornamental fish, bespoke planted aquariums, natural driftwood hardscape and thoughtful aquascaping — sourced and discussed personally to match your space.",
      primaryCtaLabel: "Enquire on WhatsApp",
      secondaryCtaLabel: "Submit Website Enquiry",
    },
    showcase: {
      eyebrow: "Product Showcase · Howrah & Kolkata",
      heading: "Crafted Living\nWorks in Glass",
      leadParagraph:
        "Every bespoke aquarium, sculpted driftwood centerpiece, and open-top fern paludarium at EcoGlass Garden is composed by hand as a living piece of interior architecture — never pulled off a mass-retail shelf.",
      bodyParagraph:
        "From intimate cylindrical desktop nano ecosystems and mossy stone paludarium bowls to custom rimless planted community tanks teeming with ornamental fish, each creation is tailored to your room's light, proportions, and calm daily rhythm. Drag or click any work on the spiral to explore details — availability, sizing, and quotations are shared personally on WhatsApp or phone.",
    },
    services: {
      items: [
        {
          index: "01",
          title: "Custom Aquariums",
          tag: "Bespoke Rimless & Nano Builds",
          description:
            "Tailored rimless glass tanks and cylindrical desktop ecosystems matched to your room proportions, natural light, and daily calm.",
          image: "/images/showcase/rectangular-interior.jpg",
          categorySlug: "custom-aquariums",
        },
        {
          index: "02",
          title: "Natural Aquascaping",
          tag: "Driftwood & Hardscape Layouts",
          description:
            "Organic underwater landscapes sculpted with cured natural driftwood, layered Seiryu & Dragon stone, and living emerald moss.",
          image: "/images/collections/aquascaping.jpg",
          categorySlug: "aquascaping",
        },
        {
          index: "03",
          title: "Planted Ecosystems",
          tag: "Paludariums & Live Flora",
          description:
            "Open-top fern paludariums and lush planted tanks balancing emergent foliage, fertile aquasoils, and thriving submerged stems.",
          image: "/images/showcase/paludarium-interior.jpg",
          categorySlug: "planted-aquariums",
        },
        {
          index: "04",
          title: "Ornamental Fish",
          tag: "Sourcing & Compatibility",
          description:
            "Personal guidance on peaceful freshwater species pairings, water conditioning, and responsibly sourced ornamental fish.",
          image: "/images/collections/ornamental-fish.jpg",
          categorySlug: "ornamental-fish",
        },
        {
          index: "05",
          title: "Setup & Lighting",
          tag: "Filtration, LED & Care",
          description:
            "Curated quiet filtration, full-spectrum plant LEDs, glass lily pipes, substrates, and ongoing aquascaping care guidance.",
          image: "/images/collections/equipment.jpg",
          categorySlug: "equipment",
        },
      ],
    },
    about: {
      title: "Crafted Around Living Balance, Not Mass Retail",
      story:
        "EcoGlass Garden is a dedicated aquatic studio serving hobbyists, homes and offices across Howrah and Kolkata. Every aquarium, fish pairing and piece of natural driftwood is selected thoughtfully — which is why we work on an order-first enquiry basis, guiding your choices personally before anything is confirmed.",
      workflowNote:
        "Discover our collections, explore authentic completed aquarium creations, and connect over WhatsApp or the enquiry form. Availability, sourcing, pricing and fulfilment are always discussed directly with you.",
    },
    contact: {
      businessName: "EcoGlass Garden",
      location: "Howrah & Kolkata, West Bengal, India",
      whatsappNumber: process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP?.trim() || "919830085061",
      phoneDisplay: process.env.NEXT_PUBLIC_BUSINESS_PHONE?.trim() || "+91 98300 85061",
      hours: "Monday – Sunday · 10:00 AM – 8:00 PM IST",
      enquiryNote:
        "Pricing, sourcing, pickup or custom installation arrangements are confirmed individually after an enquiry or phone discussion.",
      studioPhotoPath: "/images/showcase/studio-trio.jpg",
      studioPhotoCaption: "Built to order — no mass-retail stock",
    },
    business_information: {
      serviceArea: "Howrah & Kolkata, West Bengal",
      model: "Order-first enquiry & personal consultation",
      privacySummary:
        "We collect your name, phone number, enquiry details and optional reference photograph strictly to discuss your EcoGlass Garden request. Reference photographs are stored privately and never published publicly. You may request deletion of your enquiry information at any time via phone or WhatsApp.",
    },
    banners: {
      heroBannerPath: "/images/gallery/rectangular-planted-studio.jpg",
      heroBannerAlt: "Authentic EcoGlass Garden planted freshwater aquarium",
      announcement:
        "Serving Howrah & Kolkata · Custom Aquariums, Ornamental Fish & Aquascaping by Personal Consultation",
    },
  };

  return {
    categories,
    products,
    gallery_projects,
    enquiries: [],
    notification_outbox: [],
    site_content,
    upload_intents: [],
  };
}
