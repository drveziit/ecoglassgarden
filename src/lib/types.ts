// Core domain models strictly adhering to PRD v1.0 & TDD v1.0.
// Explicitly excludes pricing, stock/inventory, availability status, cart, checkout, and CRM stages.

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url?: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  storage_path: string;
  alt_text: string;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  name: string;
  slug: string;
  description: string;
  highlights: string[];
  specifications: Record<string, string>;
  is_featured: boolean;
  is_published: boolean;
  images: ProductImage[];
  created_at: string;
  updated_at: string;
}

export interface GalleryImage {
  id: string;
  project_id: string;
  storage_path: string;
  alt_text: string;
  sort_order: number;
  created_at: string;
}

export interface GalleryProject {
  id: string;
  title: string;
  slug: string;
  description: string;
  is_published: boolean;
  sort_order: number;
  images: GalleryImage[];
  created_at: string;
  updated_at: string;
}

export type OutboxStatus = "pending" | "processing" | "sent" | "failed";

export interface NotificationOutboxJob {
  id: string;
  enquiry_id: string;
  status: OutboxStatus;
  attempt_count: number;
  next_attempt_at: string;
  locked_at: string | null;
  sent_at: string | null;
  provider_message_id: string | null;
  last_error: string | null;
  created_at: string;
}

export interface Enquiry {
  id: string;
  full_name: string;
  phone: string;
  category_id: string | null;
  category_label: string;
  message: string;
  reference_image_path: string | null;
  reference_image_signed_url?: string | null;
  source: string;
  created_at: string;
  notification?: NotificationOutboxJob | null;
}

export interface UploadIntent {
  id: string;
  storage_path: string;
  content_type: string;
  file_size: number;
  expires_at: string;
  consumed_at: string | null;
  created_at: string;
}

export type SiteContentKey =
  | "hero"
  | "showcase"
  | "services"
  | "about"
  | "contact"
  | "business_information"
  | "banners";

export interface HeroContent {
  eyebrow: string;
  bio?: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
}

export interface ShowcaseContent {
  eyebrow: string;
  heading: string;
  leadParagraph: string;
  bodyParagraph: string;
}

export interface ServiceItemContent {
  index: string;
  title: string;
  tag: string;
  description: string;
  image: string;
  categorySlug: string;
}

export interface ServicesContent {
  items: ServiceItemContent[];
}

export interface AboutContent {
  title: string;
  story: string;
  workflowNote: string;
}

export interface ContactContent {
  businessName: string;
  location: string;
  whatsappNumber: string;
  phoneDisplay: string;
  hours: string;
  enquiryNote: string;
  studioPhotoPath?: string;
  studioPhotoCaption?: string;
}

export interface BusinessInfoContent {
  serviceArea: string;
  model: string;
  privacySummary: string;
}

export interface BannersContent {
  heroBannerPath: string;
  heroBannerAlt: string;
  announcement: string;
}

export interface SiteContentMap {
  hero: HeroContent;
  showcase: ShowcaseContent;
  services: ServicesContent;
  about: AboutContent;
  contact: ContactContent;
  business_information: BusinessInfoContent;
  banners: BannersContent;
}

export interface AdminSession {
  email: string;
  role: "admin";
  mode: "supabase" | "local";
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}
