import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { localeTags, routing, type Locale } from "@/i18n/routing";
import { site } from "./site";

/** The site's pages, in navigation order after home. Case studies live under /projects/<slug>. */
export const pages = ["/", "/about", "/labs", "/research", "/builds", "/security", "/contact"] as const;
export type PagePath = (typeof pages)[number];

/** A path as it is served in a locale: English keeps clean URLs, other locales are prefixed. */
export function localizedPath(locale: string, path: string): string {
  if (locale === routing.defaultLocale) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Canonical URL and the language alternates of one path, as metadata wants them. */
export function alternatesFor(locale: string, path: string): NonNullable<Metadata["alternates"]> {
  return {
    canonical: localizedPath(locale, path),
    languages: Object.fromEntries(routing.locales.map((l) => [localeTags[l as Locale], localizedPath(l, path)])),
  };
}

/** Metadata for a page: its title (the layout adds "· Alvi Ador"), description, canonical, alternates and card. */
export async function pageMetadata({ locale, path, title, description }: { locale: string; path: string; title: string; description: string }): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "site" });
  return {
    title,
    description,
    alternates: alternatesFor(locale, path),
    openGraph: {
      type: "profile",
      locale: localeTags[locale as Locale] ?? "en",
      url: localizedPath(locale, path),
      siteName: site.handle,
      title: `${title} · ${site.handle}`,
      description,
      images: [{ url: site.portrait.src, width: site.portrait.width, height: site.portrait.height, alt: t("portraitAlt") }],
    },
  };
}
