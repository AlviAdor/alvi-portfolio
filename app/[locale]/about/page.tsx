import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import About from "@/components/sections/About";
import Certifications from "@/components/sections/Certifications";
import Roadmap from "@/components/sections/Roadmap";
import Skills from "@/components/sections/Skills";
import { getResearchData } from "@/lib/research";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return pageMetadata({ locale, path: "/about", title: t("about"), description: "Who Md. Faizal Alvi Sarker is: the story, the academic and merit roadmap, verified credentials and a 3D map of skills." });
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const research = await getResearchData();

  return (
    <main id="main">
      <About data={{ papers: research.papers, repos: [] }} />
      <Roadmap />
      <Certifications />
      <Skills />
    </main>
  );
}
