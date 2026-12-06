import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Security from "@/components/sections/Security";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [t, tm] = await Promise.all([getTranslations({ locale, namespace: "nav" }), getTranslations({ locale, namespace: "meta" })]);
  return pageMetadata({ locale, path: "/security", title: t("security"), description: tm("security") });
}

export default async function SecurityPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main id="main">
      <Security />
    </main>
  );
}
