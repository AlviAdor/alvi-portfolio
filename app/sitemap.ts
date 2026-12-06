import type { MetadataRoute } from "next";
import { localeTags, routing, type Locale } from "@/i18n/routing";
import { projectSlugs } from "@/lib/projects";
import { localizedPath, pages } from "@/lib/seo";
import { site } from "@/lib/site";

/** Every page and case study, in every locale, each listing its language alternates. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths: string[] = [...pages, ...projectSlugs.map((slug) => `/projects/${slug}`)];
  const url = (locale: string, path: string) => new URL(localizedPath(locale, path), site.url).toString();
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: url(locale, path),
      changeFrequency: path === "/" || path === "/research" || path === "/builds" ? ("weekly" as const) : ("monthly" as const),
      priority: path === "/" ? 1 : path.startsWith("/projects/") ? 0.6 : 0.8,
      alternates: { languages: Object.fromEntries(routing.locales.map((l) => [localeTags[l as Locale], url(l, path)])) },
    })),
  );
}
