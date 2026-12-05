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
  const t = await getTranslations({ locale, namespace: "nav" });
  return pageMetadata({ locale, path: "/security", title: t("security"), description: "How this site is defended in depth: per-request CSP nonces, hardened headers, rate limiting, bot checks, signed form tokens and sanitisation." });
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
