import { projectBases, type ProjectBase } from "./projects";

/*
 * The evidence behind the film on the home page (components/sections/
 * Hypermotion.tsx): one artefact per claim (a scan, a training curve, a
 * confusion matrix, two screens of running builds), each with the single
 * figure the claim rests on, read off the artefact or its case study, and
 * the exact detail it was read from. The line under each figure is
 * translated (messages → proof.claims.*). Keep every figure true to its
 * artefact: if a screenshot changes, re-read the figure and the detail.
 */

/** The number a claim is built around, split so the digits can count up. */
export interface ProofFigure {
  prefix?: string;
  value: number;
  suffix?: string;
}

export const figureText = (figure: ProofFigure): string => `${figure.prefix ?? ""}${figure.value}${figure.suffix ?? ""}`;

export interface EvidenceChapter {
  /** Also the message key: proof.claims.<id>. */
  id: string;
  /** Case study the artefact comes from (its title is messages → projects.<slug>.title). */
  slug: string;
  shot: ProjectBase["shots"][number];
  /** The detail that proves the claim, in image coordinates (0..1 across, 0..1 down). The leader line ends on it. */
  detail: [number, number];
  /** Lines quoted from the artefact, set as live text so they stay sharp at any pixel density. */
  readout?: string[];
  /** Light-background plot, redrawn dark so the stage never flashes white. */
  plot: boolean;
  figure: ProofFigure;
}

type EvidenceOptions = Pick<EvidenceChapter, "detail" | "plot" | "figure" | "readout">;

/** Resolves the artefact from lib/projects.ts, so a renamed screenshot fails the build instead of the page. */
function evidence(id: string, slug: string, file: string, options: EvidenceOptions): EvidenceChapter {
  const project = projectBases.find((p) => p.slug === slug);
  const shot = project?.shots.find((s) => s.src.endsWith(`/${file}`));
  if (!project || !shot) throw new Error(`proof: "${file}" is not a shot of project "${slug}"`);
  return { id, slug, shot, ...options };
}

export const evidenceChapters: EvidenceChapter[] = [
  // Nmap against an unknown host: three services answered (FTP, SSH, HTTP)
  evidence("scan", "security-assessment", "security-assessment-nmap.png", {
    detail: [0.25, 0.39],
    plot: false,
    figure: { value: 3 },
    readout: ["21/tcp  open  ftp", "22/tcp  open  ssh", "80/tcp  open  http"],
  }),
  // validation accuracy settles above 0.98 by the end of the 15 epochs
  evidence("train", "cnn-custom-dataset", "cnn-training-curves.png", {
    detail: [0.9, 0.16],
    plot: true,
    figure: { value: 98, suffix: "%+" },
  }),
  // off-diagonal cells of the confusion matrix: 3 + 3 + 4 + 1 + 1 + 10
  evidence("measure", "cnn-custom-dataset", "cnn-confusion-matrix.png", {
    detail: [0.47, 0.76],
    plot: true,
    figure: { value: 22 },
    readout: ["wild → dog   10", "dog → cat     4", "cat → dog     3"],
  }),
  evidence("encrypt", "secure-auth-demo", "secure-auth-register.png", {
    detail: [0.17, 0.09],
    plot: false,
    figure: { prefix: "AES-", value: 256 },
  }),
  // the mode-select screen lists them: Classic, Speed, Zen, Rapid Fire, Gauntlet
  evidence("game", "dx-ball", "dxball-menu.png", {
    detail: [0.5, 0.565],
    plot: false,
    figure: { value: 5 },
  }),
];
