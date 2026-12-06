import { getTranslations } from "next-intl/server";
import { localizeProjects, type CaseStudyText, type Project, type ProjectText } from "./projects";

/*
 * Server-side access to the words that live in messages/<locale>.json but
 * belong to structured content (lib/projects.ts and friends). Client
 * components use the hooks in lib/use-content.ts.
 */

/** Every project with its card text in the request's language (or `locale`). */
export async function getProjects(locale?: string): Promise<Project[]> {
  const t = locale ? await getTranslations({ locale, namespace: "projects" }) : await getTranslations("projects");
  return localizeProjects((slug) => t.raw(slug) as ProjectText);
}

/** The full write-up of one case study. */
export async function getCaseStudy(slug: string, locale?: string): Promise<CaseStudyText> {
  const t = locale ? await getTranslations({ locale, namespace: "caseStudies" }) : await getTranslations("caseStudies");
  return t.raw(slug) as CaseStudyText;
}
