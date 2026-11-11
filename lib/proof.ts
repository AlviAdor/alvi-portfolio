import { projects, type ProjectShot } from "./projects";

/*
 * The proof sequence between the hero and About. The stage pins and the
 * visitor's scroll flies the camera through one artefact after another: a
 * scan, a training curve, a confusion matrix, a screen of a running build.
 * Each chapter is built around the single figure its claim rests on, read off
 * the artefact or its case study; the line under it is translated
 * (messages → proof.claims.*).
 */

/** Where the artefact sits on a wide stage; on a narrow one it always takes the top band. */
export type ProofLayout = "right" | "left" | "top" | "tall";

/** The number a chapter is built around, split so the digits can count up. */
export interface ProofFigure {
  prefix?: string;
  value: number;
  suffix?: string;
}

export const figureText = (figure: ProofFigure): string => `${figure.prefix ?? ""}${figure.value}${figure.suffix ?? ""}`;

interface Chapter {
  /** Also the message key (proof.claims.<id>) for chapters that carry a figure. */
  id: string;
  /** How much scrolling the chapter takes, in viewport heights × 100. */
  length: number;
}

export interface EvidenceChapter extends Chapter {
  kind: "evidence";
  /** Case study the artefact comes from. */
  slug: string;
  title: string;
  shot: ProjectShot;
  layout: ProofLayout;
  fit: "cover" | "contain";
  /** Which part of the artefact stays in frame when it is cropped (0..1 across, 0..1 down). */
  focus: [number, number];
  /** The detail that proves the claim, in image coordinates (0..1). The camera flies into it. */
  detail: [number, number];
  /** How far the frame is pushed in on that detail while the chapter holds (1 = whole artefact). */
  rest: number;
  /** Lines quoted from the artefact, set as live text so they stay sharp at any pixel density. */
  readout?: string[];
  /** Light-background plot, redrawn dark so the stage never flashes white. */
  plot: boolean;
  figure: ProofFigure;
}

export interface LanguagesChapter extends Chapter {
  kind: "languages";
  figure: ProofFigure;
}

export type ProofChapter = (Chapter & { kind: "hook" }) | (Chapter & { kind: "end" }) | EvidenceChapter | LanguagesChapter;

type EvidenceOptions = Pick<EvidenceChapter, "layout" | "fit" | "focus" | "detail" | "rest" | "plot" | "figure" | "readout">;

/** Resolves the artefact from lib/projects.ts, so a renamed screenshot fails the build instead of the page. */
function evidence(id: string, slug: string, file: string, options: EvidenceOptions): EvidenceChapter {
  const project = projects.find((p) => p.slug === slug);
  const shot = project?.shots.find((s) => s.src.endsWith(`/${file}`));
  if (!project || !shot) throw new Error(`proof: "${file}" is not a shot of project "${slug}"`);
  return { id, kind: "evidence", length: 70, slug, title: project.title, shot, ...options };
}

export const proofChapters: ProofChapter[] = [
  { id: "hook", kind: "hook", length: 48 },
  // Nmap against an unknown host: three services answered (FTP, SSH, HTTP)
  evidence("scan", "security-assessment", "security-assessment-nmap.png", {
    layout: "right",
    fit: "cover",
    focus: [0.22, 0.42],
    detail: [0.25, 0.39],
    rest: 1.45,
    plot: false,
    figure: { value: 3 },
    readout: ["21/tcp  open  ftp", "22/tcp  open  ssh", "80/tcp  open  http"],
  }),
  // validation accuracy settles above 0.98 by the end of the 15 epochs
  evidence("train", "cnn-custom-dataset", "cnn-training-curves.png", {
    layout: "top",
    fit: "contain",
    focus: [0.5, 0.5],
    detail: [0.9, 0.16],
    rest: 1,
    plot: true,
    figure: { value: 98, suffix: "%+" },
  }),
  // off-diagonal cells of the confusion matrix: 3 + 3 + 4 + 1 + 1 + 10
  evidence("measure", "cnn-custom-dataset", "cnn-confusion-matrix.png", {
    layout: "left",
    fit: "contain",
    focus: [0.5, 0.5],
    detail: [0.47, 0.76],
    rest: 1,
    plot: true,
    figure: { value: 22 },
    readout: ["wild → dog   10", "dog → cat     4", "cat → dog     3"],
  }),
  evidence("encrypt", "secure-auth-demo", "secure-auth-register.png", {
    layout: "tall",
    fit: "cover",
    focus: [0.5, 0.04],
    detail: [0.17, 0.09],
    rest: 1,
    plot: false,
    figure: { prefix: "AES-", value: 256 },
  }),
  // the mode-select screen lists them: Classic, Speed, Zen, Rapid Fire, Gauntlet
  evidence("game", "dx-ball", "dxball-menu.png", {
    layout: "left",
    fit: "cover",
    focus: [0.5, 0.55],
    detail: [0.5, 0.565],
    rest: 1.16,
    plot: false,
    figure: { value: 5 },
  }),
  { id: "languages", kind: "languages", length: 60, figure: { value: 6 } },
  { id: "end", kind: "end", length: 46 },
];

export const evidenceChapters = proofChapters.filter((chapter): chapter is EvidenceChapter => chapter.kind === "evidence");

/** Scroll position (in the same units as `length`) at which each chapter starts. */
export const chapterStarts = proofChapters.reduce<number[]>((starts, _, i) => [...starts, i === 0 ? 0 : (starts[i - 1] ?? 0) + (proofChapters[i - 1]?.length ?? 0)], []);

export const proofLength = proofChapters.reduce((sum, chapter) => sum + chapter.length, 0);
