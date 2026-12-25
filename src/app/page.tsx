import React from "react";
import { CollectionsAndProducts } from "@/components/public/CollectionsAndProducts";
import { ContactAndEnquiry } from "@/components/public/ContactAndEnquiry";
import { Hero } from "@/components/public/Hero";
import { Navigation } from "@/components/public/Navigation";
import { ServicesAndAbout } from "@/components/public/ServicesAndAbout";
import {
  getSiteContent,
  listCategories,
  listProducts,
} from "@/lib/repository";

export const revalidate = 120;

export default async function HomePage() {
  const [categories, products, content] = await Promise.all([
    listCategories(false),
    listProducts({ includeUnpublished: false }),
    getSiteContent(),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: content.contact.businessName,
    description: content.about.story,
    areaServed: ["Howrah", "Kolkata", "West Bengal"],
    telephone: content.contact.phoneDisplay,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Howrah",
      addressRegion: "West Bengal",
      addressCountry: "IN",
    },
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-forest-abyss)" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Navigation contact={content.contact} announcement={content.banners.announcement} />

      <main>
        <Hero hero={content.hero} businessName={content.contact.businessName} />
        <CollectionsAndProducts
          categories={categories}
          products={products}
          contact={content.contact}
          showcase={content.showcase}
        />
        <ServicesAndAbout
          categories={categories}
          services={content.services}
          about={content.about}
          businessInfo={content.business_information}
        />
        <ContactAndEnquiry
          categories={categories}
          contact={content.contact}
          businessInfo={content.business_information}
        />
      </main>

      <footer
        className="py-10 text-xs"
        style={{
          backgroundColor: "var(--bg-deep-moss)",
          borderTop: "1px solid var(--border-subtle)",
          color: "var(--text-mist-grey)",
        }}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img src="/images/logo.png" alt="EcoGlass Garden" className="h-7 w-auto" />
            <span>
              &copy; {new Date().getFullYear()} {content.contact.businessName} · {content.contact.location}
            </span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#collections" className="hover:underline">
              Collections
            </a>
            <a href="#products" className="hover:underline">
              Showcase
            </a>
            <a href="#enquiry" className="hover:underline">
              Enquiry
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
