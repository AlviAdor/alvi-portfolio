import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Builds from "@/components/sections/Builds";
import { getGitHubData } from "@/lib/github";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [t, tm] = await Promise.all([getTranslations({ locale, namespace: "nav" }), getTranslations({ locale, namespace: "meta" })]);
  return pageMetadata({ locale, path: "/builds", title: t("builds"), description: tm("builds") });
}

export default async function BuildsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const github = await getGitHubData();

  return (
    <main id="main">
      <Builds data={github} />
    </main>
  );
}
