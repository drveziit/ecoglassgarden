import type { Metadata } from "next";
import { Cormorant_Garamond, Kaushan_Script, Plus_Jakarta_Sans } from "next/font/google";
import { MotionProvider } from "@/components/motion/MotionProvider";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const script = Kaushan_Script({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-script",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "EcoGlass Garden | Ornamental Fish, Custom Aquariums & Aquascaping in Howrah & Kolkata",
  description:
    "EcoGlass Garden is a premium aquatic studio in Howrah and Kolkata specialising in ornamental fish, custom planted aquariums, natural driftwood, hardscape, aquatic plants and bespoke aquascaping by personal enquiry.",
  keywords: [
    "EcoGlass Garden",
    "aquarium shop Howrah",
    "planted aquarium Kolkata",
    "custom aquariums Kolkata",
    "ornamental fish Howrah",
    "aquascaping Kolkata",
    "aquarium driftwood West Bengal",
    "aquatic plants Howrah",
  ],
  openGraph: {
    title: "EcoGlass Garden — Premium Aquatic Studio in Howrah & Kolkata",
    description:
      "Explore ornamental fish, custom planted aquariums, natural driftwood hardscape and authentic aquarium creations. Connect directly on WhatsApp or submit an enquiry.",
    type: "website",
    locale: "en_IN",
    siteName: "EcoGlass Garden",
    images: [
      {
        url: "/images/gallery/rectangular-planted-studio.jpg",
        width: 1200,
        height: 1600,
        alt: "EcoGlass Garden custom planted freshwater aquarium",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${script.variable}`}>
      <head>
        <link rel="preload" as="image" href="/plates/pond-bed.jpg" fetchPriority="high" />
        <link rel="preload" as="image" href="/plates/koi-straight.png" fetchPriority="high" />
      </head>
      <body className="min-h-screen antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
