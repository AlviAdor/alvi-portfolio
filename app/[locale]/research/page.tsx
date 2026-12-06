import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Research from "@/components/sections/Research";
import { getResearchData } from "@/lib/research";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [t, tm] = await Promise.all([getTranslations({ locale, namespace: "nav" }), getTranslations({ locale, namespace: "meta" })]);
  return pageMetadata({ locale, path: "/research", title: t("research"), description: tm("research") });
}

export default async function ResearchPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const research = await getResearchData();

  return (
    <main id="main">
      <Research data={research} />
    </main>
  );
}
