import type { Paper } from "./types";

/**
 * Single source of truth for everything personal on the site. Edit here;
 * sections, the terminal, metadata and the API fallbacks all read from it.
 */
/** Vercel sets this on every build and request to the project's production domain (no scheme). Server only. */
function productionOrigin(): string | undefined {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return domain ? `https://${domain}` : undefined;
}

export const site = {
  name: "Md. Faizal Alvi Sarker",
  handle: "Alvi Ador",
  shortName: "Alvi",
  timezone: "Asia/Dhaka",
  email: "sarker.faizal2537@gmail.com",
  /**
   * Canonical origin: metadata, social cards, JSON-LD and security.txt are built from it, so it
   * must be an address that really serves this site. In order: an explicit NEXT_PUBLIC_SITE_URL,
   * then the project's production domain as Vercel reports it (which follows a renamed or
   * custom domain by itself), then the known production address.
   */
  url: process.env.NEXT_PUBLIC_SITE_URL || productionOrigin() || "https://alviador.vercel.app",
  github: { user: "AlviAdor", url: "https://github.com/AlviAdor" },
  linkedin: "https://www.linkedin.com/in/alviador",
  researchgate: "https://www.researchgate.net/search/researcher?q=Md.%20Faizal%20Alvi%20Sarker",
  /** Name exactly as it appears on ResearchGate-minted DOIs (DataCite creators.name). */
  researchgateCreatorName: "MD. Faizal Alvi Sarker",
  openalexAuthorId: process.env.OPENALEX_AUTHOR_ID ?? "A5147350797",
  /**
   * Base URL of the Secure Auth Demo backend (with trailing slash), e.g.
   * "https://alviador.freehosting.dev/". When set, the contact form offers an
   * end-to-end encrypted channel into the zero-knowledge inbox and the Secure
   * Auth case study links to the live demo. Empty = feature hidden.
   */
  secureMessagingBase: process.env.NEXT_PUBLIC_SECURE_MESSAGING_BASE ?? "",
  /** Research lines in progress beyond published work (from the About page). */
  researchInProgress: 4,
  portrait: {
    src: "/alvi-ador.jpg",
    width: 1000,
    height: 1246,
    /** Face region in UV space (0..1, origin bottom-left) used by the scanner frame. */
    faceBox: { x: 0.37, y: 0.7, w: 0.25, h: 0.25 },
  },
} as const;

/** First-visit greeting cycle (one per session). */
export const greetings = ["Greetings", "Hello", "Assalamu alaikum", "স্বাগতম", "Hola", "Salut", "Hallo", "こんにちは", "Ciao", "Merhaba", "Xin chào", "你好", "مرحبا", "Привет", "Bonjour"];

/** The four security deep dives from the original portfolio, backed by the Secure Auth Demo. Words: messages → security.pillars.<id>. */
export const securityPillarIds = ["authentication", "validation", "integrity", "messaging"] as const;
export type SecurityPillarId = (typeof securityPillarIds)[number];

export interface CuratedProject {
  stack: string[];
  featured?: boolean;
}

/**
 * Context for repositories that don't have a full case study in lib/projects.ts.
 * Their one-line description is in messages → builds.notes.<repo>; repos not
 * listed there fall back to their GitHub description.
 */
export const projectNotes: Record<string, CuratedProject> = {
  "shopify-3d-store": { stack: ["TypeScript", "3D", "E-commerce"], featured: true },
  "Demo-Shop": { stack: ["TypeScript", "Web"], featured: true },
  "Sales-Intelligence-Data-Analysis": { stack: ["Python", "Pandas", "Matplotlib"] },
  "lumina-dental": { stack: ["PHP", "MySQL"] },
  portfolio: { stack: ["HTML", "CSS", "JavaScript", "PHP"] },
};

/** Coursework/scratch repositories that are never listed. */
export const hiddenRepos = new Set(["SE_Fall-25-26", "java-Project"]);

/**
 * Research that the live sync cannot know about (work in progress) plus
 * editorial context merged onto synced records by DOI. The venue, note,
 * summary and tags are words, so they live in messages → research.papers.<id>
 * (lib/research.ts reads the English for the API and BibTeX). Titles and
 * author names stay as published.
 */
export type CuratedPaper = Omit<Paper, "bibtex" | "citations" | "source" | "venue" | "note" | "summary" | "tags">;

export const curatedResearch: CuratedPaper[] = [
  {
    id: "fer-cost-sensitive-2026",
    title: "Lightweight Cost-Sensitive Deep Learning for Real-Time Facial Emotion Recognition in Healthcare and Smart Surveillance Systems",
    authors: ["Tawsif Jawad Efty", "Jabir Al Nahean", "MD. Faizal Alvi Sarker", "Tanvir Islam"],
    year: 2026,
    status: "preprint",
    doi: "10.13140/RG.2.2.33309.88804",
    url: "https://www.researchgate.net/doi/10.13140/RG.2.2.33309.88804",
    pdfUrl: null,
  },
  {
    id: "cancersense",
    title: "Cancer Sense: Can We Trust Pan-Cancer Classifiers on New Data?",
    // supervisor last
    authors: ["Md. Faizal Alvi Sarker", "Jabir-Al-Nahean", "Sakib-Al-Hasan", "Dr. Debajyoty Karmakar"],
    affiliation: "aiub",
    year: 2026,
    status: "in-progress",
    doi: null,
    url: null,
    pdfUrl: null,
  },
  {
    id: "oct-c8-multiscale",
    title: "Multi-Scale CNN with a Confusion-Aware Head for Eight-Class Retinal OCT Classification",
    authors: ["Md. Faizal Alvi Sarker"],
    affiliation: "aiub",
    year: 2026,
    status: "in-progress",
    doi: null,
    url: null,
    pdfUrl: null,
  },
  {
    id: "quiet-signal-c2",
    title: "Catching the Quiet Signal: An Interval-Stratified Benchmark of C2 Beaconing Detection",
    authors: ["Md. Faizal Alvi Sarker", "Md. Mazid-Ul-Haque"],
    affiliation: "aiub",
    year: 2026,
    status: "accepted",
    doi: null,
    url: null,
    pdfUrl: null,
  },
];

export type SkillGroup = "ai" | "web" | "systems" | "security";

export interface SkillNode {
  id: string;
  group: SkillGroup;
  /** 1 (supporting) … 3 (core) – drives node radius. */
  weight: 1 | 2 | 3;
}

/** Colour per discipline; the names are in messages → skills.groups.<group>. */
export const skillGroups: Record<SkillGroup, { color: string }> = {
  ai: { color: "#00F0FF" },
  web: { color: "#6366F1" },
  systems: { color: "#A5B4FC" },
  security: { color: "#F472B6" },
};

export const skills: SkillNode[] = [
  { id: "PyTorch", group: "ai", weight: 3 },
  { id: "EfficientNet", group: "ai", weight: 3 },
  { id: "TinyML", group: "ai", weight: 2 },
  { id: "CNNs", group: "ai", weight: 3 },
  { id: "Computer Vision", group: "ai", weight: 3 },
  { id: "Grad-CAM", group: "ai", weight: 1 },
  { id: "scikit-learn", group: "ai", weight: 2 },
  { id: "Python", group: "systems", weight: 3 },
  { id: "NumPy / Pandas", group: "systems", weight: 2 },
  { id: "C++", group: "systems", weight: 2 },
  { id: "OpenGL", group: "systems", weight: 1 },
  { id: "SQL", group: "systems", weight: 2 },
  { id: "C# / .NET", group: "systems", weight: 1 },
  { id: "TypeScript", group: "web", weight: 3 },
  { id: "Next.js", group: "web", weight: 3 },
  { id: "React", group: "web", weight: 2 },
  { id: "WebGL", group: "web", weight: 3 },
  { id: "Three.js", group: "web", weight: 2 },
  { id: "PHP", group: "web", weight: 1 },
  { id: "Threat modelling", group: "security", weight: 2 },
  { id: "Network forensics", group: "security", weight: 2 },
  { id: "Kali / Metasploit", group: "security", weight: 1 },
  { id: "Applied cryptography", group: "security", weight: 3 },
  { id: "Wireshark / Nmap", group: "security", weight: 1 },
  { id: "Java", group: "systems", weight: 1 },
  { id: "MVC / MySQL", group: "web", weight: 2 },
];

export const skillLinks: [string, string][] = [
  ["PyTorch", "EfficientNet"],
  ["PyTorch", "CNNs"],
  ["PyTorch", "Python"],
  ["PyTorch", "Grad-CAM"],
  ["EfficientNet", "TinyML"],
  ["EfficientNet", "Computer Vision"],
  ["CNNs", "Computer Vision"],
  ["CNNs", "Grad-CAM"],
  ["TinyML", "C++"],
  ["TinyML", "Computer Vision"],
  ["scikit-learn", "Python"],
  ["scikit-learn", "Network forensics"],
  ["NumPy / Pandas", "Python"],
  ["NumPy / Pandas", "scikit-learn"],
  ["Computer Vision", "WebGL"],
  ["C++", "OpenGL"],
  ["OpenGL", "WebGL"],
  ["WebGL", "Three.js"],
  ["Three.js", "React"],
  ["React", "Next.js"],
  ["Next.js", "TypeScript"],
  ["TypeScript", "React"],
  ["Next.js", "SQL"],
  ["PHP", "SQL"],
  ["PHP", "Threat modelling"],
  ["C# / .NET", "SQL"],
  ["Threat modelling", "Network forensics"],
  ["Network forensics", "Kali / Metasploit"],
  ["Python", "Network forensics"],
  ["Python", "Computer Vision"],
  ["Applied cryptography", "TypeScript"],
  ["Applied cryptography", "PHP"],
  ["Applied cryptography", "Threat modelling"],
  ["Wireshark / Nmap", "Kali / Metasploit"],
  ["Wireshark / Nmap", "Network forensics"],
  ["MVC / MySQL", "PHP"],
  ["MVC / MySQL", "SQL"],
  ["Java", "C# / .NET"],
  ["Java", "C++"],
];
