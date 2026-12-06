"use client";

import { Check, Copy, ExternalLink, FileText, Quote } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { playCue } from "@/lib/audio";
import type { Paper } from "@/lib/types";

const STATUS: Record<Paper["status"], { key: string; cls: string }> = {
  published: { key: "published", cls: "border-signal/40 text-signal" },
  accepted: { key: "accepted", cls: "border-signal/40 text-signal" },
  preprint: { key: "preprint", cls: "border-neon/40 text-neon" },
  "in-progress": { key: "inProgress", cls: "border-ion/50 text-ion-soft" },
};

/** The paper's words in the page's language: curated records have them in messages → research.papers.<id>; synced-only records keep their own. */
export function usePaperText(paper: Paper) {
  const t = useTranslations("research");
  const key = `papers.${paper.id}` as const;
  const own = t.has(key) ? (t.raw(key) as { venue: string; note?: string; summary: string; tags: string[] }) : null;
  return {
    status: t(`status.${STATUS[paper.status].key}`),
    venue: own?.venue ?? paper.venue,
    note: own ? (own.note ?? null) : (paper.note ?? null),
    summary: own?.summary ?? paper.summary,
    tags: own?.tags ?? paper.tags,
  };
}

const isMe = (author: string) => /alvi\s+sarker/i.test(author.replace(/[.]/g, ""));

/** Copy the paper's BibTeX; resolves false when the clipboard is unavailable. */
export function useCopyBibtex(bibtex: string) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(bibtex);
      setCopied(true);
      playCue("success");
      window.setTimeout(() => setCopied(false), 1600);
      return true;
    } catch {
      return false;
    }
  };
  return { copied, copy };
}

/**
 * Everything a paper shows: status line, title, authors, venue, summary, tags
 * and links. The BibTeX button only reports the click: the grid card expands
 * the citation below, the paper deck turns the sheet over to it.
 *
 * `compact` is the deck's phone layout: a sheet there can't be taller than the
 * screen, so the type tightens and everything between the status line and the
 * links becomes one region that shrinks and scrolls inside the sheet.
 */
export default function PaperBody({
  paper,
  index,
  bibOpen,
  onBib,
  bibId,
  compact = false,
}: {
  paper: Paper;
  index: number;
  bibOpen: boolean;
  onBib: (open: boolean) => void;
  bibId?: string;
  compact?: boolean;
}) {
  const t = useTranslations("research");
  const status = STATUS[paper.status];
  const text = usePaperText(paper);
  const { copied, copy } = useCopyBibtex(paper.bibtex);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] tracking-[0.18em] uppercase">
        <span className="text-faint">R-{String(index + 1).padStart(2, "0")}</span>
        <span className={`border px-2 py-1 ${status.cls}`}>{text.status}</span>
        <span className="text-mute">{paper.year ?? t("noDate")}</span>
        {paper.citations !== null && <span className="text-mute">· {t("citations", { count: paper.citations })}</span>}
      </div>

      <div className={compact ? "max-md:-mr-2 max-md:scroll-fade-y max-md:min-h-0 max-md:overflow-y-auto max-md:pr-2" : undefined}>
        <h3 className={`text-xl leading-snug font-semibold tracking-tight text-balance sm:text-2xl ${compact ? "mt-4 max-sm:text-lg md:mt-6" : "mt-6"}`}>{paper.title}</h3>
        <p className="mt-3 text-sm text-mute">
          {paper.authors.map((a, i) => (
            <span key={a}>
              <span className={isMe(a) ? "text-ink underline decoration-neon/60 underline-offset-4" : ""}>{a}</span>
              {i < paper.authors.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
        {paper.affiliation && <p className="mt-1 text-xs text-faint">{t(`affiliations.${paper.affiliation}`)}</p>}
        <p className="mt-1 font-mono text-xs text-faint">
          {text.venue}
          {text.note && <span className="text-ink/80"> · {text.note}</span>}
        </p>

        {text.summary && <p className={`text-sm leading-relaxed text-ink/75 ${compact ? "mt-4 md:mt-5" : "mt-5"}`}>{text.summary}</p>}

        {text.tags.length > 0 && (
          <ul className={`flex flex-wrap gap-2 ${compact ? "mt-4 md:mt-5" : "mt-5"}`}>
            {text.tags.map((tag) => (
              <li key={tag} className="border border-line px-2 py-1 font-mono text-[10px] text-mute">
                {tag}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={`mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 font-mono text-[11px] tracking-[0.12em] uppercase ${compact ? "pt-4 md:pt-7" : "pt-7"}`}>
        {paper.pdfUrl && (
          <a href={paper.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-neon hover:text-ink">
            <FileText className="size-3.5" aria-hidden /> PDF
          </a>
        )}
        {paper.url && (
          <a href={paper.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-ink hover:text-neon">
            <ExternalLink className="size-3.5" aria-hidden /> {paper.url.includes("researchgate") ? "ResearchGate" : t("fullRecord")}
          </a>
        )}
        {paper.doi && (
          <a href={`https://doi.org/${paper.doi}`} target="_blank" rel="noopener noreferrer" className="text-mute normal-case hover:text-neon">
            doi:{paper.doi}
          </a>
        )}
        <span className="ml-auto flex items-center gap-4">
          <button type="button" onClick={() => onBib(!bibOpen)} aria-expanded={bibOpen} aria-controls={bibId} className="inline-flex items-center gap-2 text-mute hover:text-neon">
            <Quote className="size-3.5" aria-hidden /> BibTeX
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!(await copy())) onBib(true);
            }}
            aria-label={t("copyBibtex")}
            className="text-mute hover:text-neon"
          >
            {copied ? <Check className="size-3.5 text-signal" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          </button>
        </span>
      </div>
    </>
  );
}
