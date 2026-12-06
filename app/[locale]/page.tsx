import { setRequestLocale } from "next-intl/server";
import Hero from "@/components/sections/Hero";
import Hypermotion from "@/components/sections/Hypermotion";
import Portals from "@/components/sections/Portals";
import { routing } from "@/i18n/routing";
import { site } from "@/lib/site";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.name,
    alternateName: site.handle,
    url: site.url,
    image: new URL(site.portrait.src, site.url).toString(),
    jobTitle: "Cybersecurity & AI Engineer",
    email: `mailto:${site.email}`,
    address: { "@type": "PostalAddress", addressLocality: "Dhaka", addressCountry: "BD" },
    alumniOf: { "@type": "CollegeOrUniversity", name: "American International University-Bangladesh" },
    sameAs: [site.github.url, site.linkedin],
    knowsAbout: ["Cybersecurity", "DevSecOps", "Computer Vision", "Deep Learning", "Facial Emotion Recognition", "Applied Cryptography", "Web Engineering"],
  };

  return (
    <main id="main">
      <Hero />
      <Hypermotion />
      <Portals />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </main>
  );
}
