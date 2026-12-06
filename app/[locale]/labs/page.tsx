import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Labs from "@/components/sections/Labs";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [t, tm] = await Promise.all([getTranslations({ locale, namespace: "nav" }), getTranslations({ locale, namespace: "meta" })]);
  return pageMetadata({ locale, path: "/labs", title: t("labs"), description: tm("labs") });
}

export default async function LabsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main id="main">
      <Labs />
    </main>
  );
}
