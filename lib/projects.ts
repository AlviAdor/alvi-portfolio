/**
 * Case studies, carried over from the original portfolio
 * (github.com/AlviAdor/portfolio). Every entry renders as a card in the
 * Builds section and as a statically generated page at /projects/[slug].
 * This file holds what doesn't change with the language: stack, screenshots,
 * repository. The words are in messages/<locale>.json: the card text under
 * `projects.<slug>` and the full write-up under `caseStudies.<slug>`. Live
 * GitHub metadata (language, last push) is merged in by `repo` at render time.
 */

export type ProjectCategory = "security" | "fullstack" | "ml" | "graphics" | "apps";

export interface ProjectShot {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
}

export interface ProjectHighlight {
  label: string;
  title: string;
  body: string;
}

export interface ProjectBase {
  slug: string;
  category: ProjectCategory;
  stack: string[];
  shots: Omit<ProjectShot, "alt" | "caption">[];
  /** GitHub repository name under the owner, used for live metadata. */
  repo: string | null;
  repoUrl: string | null;
  featured: boolean;
}

/** The words on a card, from messages → projects.<slug>. */
export interface ProjectText {
  title: string;
  /** Short label above the title on cards ("Featured build", "Security", …). */
  kicker: string;
  /** One- or two-sentence card summary. */
  summary: string;
  shots: Pick<ProjectShot, "alt" | "caption">[];
}

/** The full write-up on the case-study page, from messages → caseStudies.<slug>. */
export interface CaseStudyText {
  /** Large headline on the case-study page. */
  headline: string;
  highlights: ProjectHighlight[];
  storyTitle: string;
  story: string[];
}

export interface Project extends Omit<ProjectBase, "shots">, Omit<ProjectText, "shots"> {
  shots: ProjectShot[];
}

export const projectBases: ProjectBase[] = [
  {
    slug: "secure-auth-demo",
    category: "security",
    stack: ["PHP","MySQL","Web Crypto API","RSA-OAEP","AES-256-GCM","WebRTC","Argon2id"],
    shots: [{ src: "/projects/secure-auth-register.png", width: 1040, height: 1700 }],
    repo: "portfolio",
    repoUrl: "https://github.com/AlviAdor/portfolio/tree/main/demos/secure-auth",
    featured: true,
  },
  {
    slug: "security-assessment",
    category: "security",
    stack: ["Kali Linux","Nmap","Metasploit","Wireshark"],
    shots: [{ src: "/projects/security-assessment-nmap.png", width: 1494, height: 950 }, { src: "/projects/security-assessment-rootshell.png", width: 1494, height: 911 }],
    repo: "Security-Assessment-of-an-Unknown-System-in-an-Isolated-Virtual-Network",
    repoUrl: "https://github.com/AlviAdor/Security-Assessment-of-an-Unknown-System-in-an-Isolated-Virtual-Network",
    featured: true,
  },
  {
    slug: "cnn-custom-dataset",
    category: "ml",
    stack: ["Python","PyTorch","Jupyter","Matplotlib","AFHQ"],
    shots: [{ src: "/projects/cnn-confusion-matrix.png", width: 567, height: 490 }, { src: "/projects/cnn-training-curves.png", width: 1189, height: 390 }],
    repo: "CNN-Development-on-Custom-Dataset",
    repoUrl: "https://github.com/AlviAdor/CNN-Development-on-Custom-Dataset",
    featured: true,
  },
  {
    slug: "ans-hospital",
    category: "fullstack",
    stack: ["PHP","MySQL","MVC","Sessions","JavaScript"],
    shots: [{ src: "/projects/ans-hospital-banner.png", width: 6912, height: 3456 }, { src: "/projects/ans-hospital-login.png", width: 2560, height: 1050 }],
    repo: "WT_Fall-25-26-",
    repoUrl: "https://github.com/AlviAdor/WT_Fall-25-26-",
    featured: true,
  },
  {
    slug: "somapura-mahavihara",
    category: "graphics",
    stack: ["C++","OpenGL","FreeGLUT"],
    shots: [],
    repo: "Somapura-Mahavihara",
    repoUrl: "https://github.com/AlviAdor/Somapura-Mahavihara",
    featured: false,
  },
  {
    slug: "dx-ball",
    category: "apps",
    stack: ["Python","pygame-ce"],
    shots: [{ src: "/projects/dxball-menu.png", width: 1400, height: 1029 }, { src: "/projects/dxball-gameplay.png", width: 1400, height: 1029 }, { src: "/projects/dxball-settings.png", width: 1400, height: 1029 }],
    repo: "DX-Ball",
    repoUrl: "https://github.com/AlviAdor/DX-Ball",
    featured: false,
  },
  {
    slug: "mobile-shop-management",
    category: "apps",
    stack: ["C#",".NET","Windows Forms","SQL Server"],
    shots: [],
    repo: "MobileShopManagementSystem",
    repoUrl: "https://github.com/AlviAdor/MobileShopManagementSystem",
    featured: false,
  },
  {
    slug: "tourismo",
    category: "apps",
    stack: ["Java","OOP","Desktop GUI"],
    shots: [],
    repo: "Tourismo",
    repoUrl: "https://github.com/AlviAdor/Tourismo",
    featured: false,
  },];

/** A project with its words in one language: `text` is t.raw("projects.<slug>"). */
export function withText(base: ProjectBase, text: ProjectText): Project {
  return { ...base, ...text, shots: base.shots.map((shot, i) => ({ ...shot, alt: text.shots[i]?.alt ?? "", caption: text.shots[i]?.caption ?? "" })) };
}

/** Every project in one language, given a lookup of projects.<slug> (t.raw from the "projects" namespace). */
export const localizeProjects = (text: (slug: string) => ProjectText): Project[] => projectBases.map((p) => withText(p, text(p.slug)));

export const projectSlugs = projectBases.map((p) => p.slug);

/** Repos represented by a case study, so the "more on GitHub" list doesn't repeat them. */
export const caseStudyRepos = new Set(projectBases.map((p) => p.repo).filter((r): r is string => r !== null && r !== "portfolio"));
