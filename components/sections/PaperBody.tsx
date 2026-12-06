"use client";

import { Check, Copy, ExternalLink, FileText, Quote } from "lucide-react";
import { useState } from "react";
import { playCue } from "@/lib/audio";
import type { Paper } from "@/lib/types";

const STATUS: Record<Paper["status"], { label: string; cls: string }> = {
  published: { label: "Published", cls: "border-signal/40 text-signal" },
  accepted: { label: "Accepted", cls: "border-signal/40 text-signal" },
  preprint: { label: "Preprint", cls: "border-neon/40 text-neon" },
  "in-progress": { label: "In progress", cls: "border-ion/50 text-ion-soft" },
};

export const statusLabel = (status: Paper["status"]) => STATUS[status].label;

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
 */
export default function PaperBody({ paper, index, bibOpen, onBib, bibId }: { paper: Paper; index: number; bibOpen: boolean; onBib: (open: boolean) => void; bibId?: string }) {
  const status = STATUS[paper.status];
  const { copied, copy } = useCopyBibtex(paper.bibtex);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] tracking-[0.18em] uppercase">
        <span className="text-faint">R-{String(index + 1).padStart(2, "0")}</span>
        <span className={`border px-2 py-1 ${status.cls}`}>{status.label}</span>
        <span className="text-mute">{paper.year ?? "n.d."}</span>
        {paper.citations !== null && <span className="text-mute">· {paper.citations} citations</span>}
      </div>

      <h3 className="mt-6 text-xl leading-snug font-semibold tracking-tight text-balance sm:text-2xl">{paper.title}</h3>
      <p className="mt-3 text-sm text-mute">
        {paper.authors.map((a, i) => (
          <span key={a}>
            <span className={isMe(a) ? "text-ink underline decoration-neon/60 underline-offset-4" : ""}>{a}</span>
            {i < paper.authors.length - 1 ? ", " : ""}
          </span>
        ))}
      </p>
      <p className="mt-1 font-mono text-xs text-faint">
        {paper.venue}
        {paper.note && <span className="text-ink/80"> · {paper.note}</span>}
      </p>

      {paper.summary && <p className="mt-5 text-sm leading-relaxed text-ink/75">{paper.summary}</p>}

      {paper.tags.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2">
          {paper.tags.map((t) => (
            <li key={t} className="border border-line px-2 py-1 font-mono text-[10px] text-mute">
              {t}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-7 font-mono text-[11px] tracking-[0.12em] uppercase">
        {paper.pdfUrl && (
          <a href={paper.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-neon hover:text-ink">
            <FileText className="size-3.5" aria-hidden /> PDF
          </a>
        )}
        {paper.url && (
          <a href={paper.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-ink hover:text-neon">
            <ExternalLink className="size-3.5" aria-hidden /> {paper.url.includes("researchgate") ? "ResearchGate" : "Full record"}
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
            aria-label="Copy BibTeX"
            className="text-mute hover:text-neon"
          >
            {copied ? <Check className="size-3.5 text-signal" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          </button>
        </span>
      </div>
    </>
  );
}
