import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("ui.notFound");
  return (
    <main className="blueprint grid min-h-[100svh] place-items-center px-6">
      <div className="glass noise max-w-md p-10 font-mono">
        <p className="text-[10px] tracking-[0.2em] text-flare uppercase">{t("tag")}</p>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">{t("title")}</h1>
        <Link href="/" className="mt-8 inline-block border border-neon/50 px-5 py-2.5 text-xs tracking-[0.14em] text-neon uppercase hover:bg-neon hover:text-obsidian">
          {t("back")}
        </Link>
      </div>
    </main>
  );
}
