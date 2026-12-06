"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { localizeProjects, type Project, type ProjectText } from "./projects";

/** Every project with its card text in the current language. */
export function useProjects(): Project[] {
  const t = useTranslations("projects");
  return useMemo(() => localizeProjects((slug) => t.raw(slug) as ProjectText), [t]);
}

/** Numbers as the language writes them (Bengali digits in Bengali, and so on). */
export function useNumber(): (n: number) => string {
  const locale = useLocale();
  return useMemo(() => {
    const fmt = new Intl.NumberFormat(locale);
    return (n: number) => fmt.format(n);
  }, [locale]);
}
