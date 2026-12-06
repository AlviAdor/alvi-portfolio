# Alvi Ador: Cybersecurity × AI Portfolio

Personal site for **Md. Faizal Alvi Sarker (Alvi Ador)**: cybersecurity & DevSecOps engineering, and AI / computer-vision research.

Next.js 15 (App Router, Server Components, Server Actions) · React 19 · next-intl (6 languages) · three.js / React Three Fiber / custom GLSL · GSAP + Lenis · Zustand · Tailwind CSS v4 · Resend · Upstash · Cloudflare Turnstile · MediaPipe (in-browser).

> **Deploying?** Follow [`docs/DEPLOY.md`](docs/DEPLOY.md): a step-by-step runbook covering accounts, secrets, Vercel, the free `alviador.is-a.dev` domain, and a post-deploy bug check.

![Hero](docs/screenshots/01-hero.jpg)

## Walkthrough

A 2:12 narrated tour with subtitles lives in [`media/walkthrough/`](media/walkthrough/): a social cut with captions burned in, a clean cut with a toggleable subtitle track, `.srt`/`.vtt` captions, a thumbnail, and a [publishing kit](media/walkthrough/PUBLISHING.md) (titles, description, chapters, LinkedIn post). The `.mp4` files are git-ignored because of their size; they are meant for YouTube/LinkedIn rather than the repo. To re-render after changes, follow [`scripts/media/REPRODUCE.md`](scripts/media/REPRODUCE.md).

## Screenshots

| | |
|---|---|
| ![Defense mode](docs/screenshots/02-hero-defense-mode.jpg) **Hero, Defense mode** with live security posture | ![Portrait scan](docs/screenshots/03-about-portrait-scan.jpg) **Portrait face scan**, background swapped in-browser |
| ![Roadmap](docs/screenshots/04-roadmap.jpg) **Academic & merit roadmap** | ![Firewall lab](docs/screenshots/05-lab-firewall.jpg) **Lab: firewall policy sandbox** |
| ![Model confidence](docs/screenshots/06-lab-model-confidence.jpg) **Lab: model-confidence threshold** | ![Header audit](docs/screenshots/07-lab-header-audit.jpg) **Lab: live header audit (A+)** |
| ![Research](docs/screenshots/08-research.jpg) **Research, synced with BibTeX** | ![Builds](docs/screenshots/09-builds.jpg) **Case studies** |
| ![Credentials](docs/screenshots/10-credentials.jpg) **Credentials: verified vs. in preparation** | ![Security](docs/screenshots/11-security.jpg) **Security deep dives** |
| ![Contact](docs/screenshots/12-contact.jpg) **Hardened contact form** | ![Terminal](docs/screenshots/13-terminal.jpg) **Terminal: `security-audit`, `certs`** |
| ![Bengali](docs/screenshots/14-bengali.jpg) **বাংলা** | ![Japanese](docs/screenshots/15-japanese.jpg) **日本語** |

<p>
  <img src="docs/screenshots/17-mobile-hero.jpg" width="250" alt="Mobile hero">
  <img src="docs/screenshots/18-mobile-roadmap.jpg" width="250" alt="Mobile roadmap">
  <img src="docs/screenshots/19-mobile-labs.jpg" width="250" alt="Mobile labs">
</p>

---

## Run locally

```bash
npm install
cp .env.example .env.local     # fill in what you need; everything degrades gracefully
npm run dev                    # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint` | ESLint |
| `npm run check:i18n` | Every locale has the same keys and `{placeholders}` as English |
| `npm run verify` | All of the above plus a production build: the same gate CI runs |

Node ≥ 20.9.

## Pages

Each page has its own 3D scroll scene. All of them fall back to a still layout with reduced motion (the OS setting or the site's own toggle), and the server renders that still layout. Phones get the same scenes as desktop on a lighter budget (fewer particles, lower resolution). The WebGL scenes lower their resolution to hold the frame rate rather than switching off; only a missing WebGL 2, a software renderer, Save-Data or a lost GPU context drops them to their CSS versions.

| Route | What's there | Scene |
|---|---|---|
| `/` | Hero, the proof film, portals to the other pages | **Proof film**: a pinned, scroll-scrubbed product film. The artefacts stack into one slab, explode into layers, then motion-blurred cuts dive into each one, where a figure is called out with a leader line to the exact detail it was read from (the Nmap scan, training curves, confusion matrix, running builds, six languages). It pulls back to the wordmark at the end. A play button runs it at film speed and a chapter rail jumps to any shot |
| `/about` | Story, merit roadmap, credentials, skill graph | The roadmap tilts with the scroll: tipped back on the way in, flat while it's in use, tipped forward on the way out. Credentials stand up from lying tipped back. **Only verified credentials are shown as earned** (Cisco Ethical Hacker, IELTS); Security+, CEH and TryHackMe sit in a labelled "In preparation" rail |
| `/labs` | Firewall policy sandbox, model-confidence threshold (optional on-device camera), live audit of this site's headers | **Rack**: the labs are units in an equipment rack beside the console. The rack swings into view, the units slide out as their LEDs come on, and the selected lab's unit pulls out while its panel slides into the console |
| `/research` | Papers, synced from DataCite + OpenAlex, live BibTeX | **Deck**: a pile of sheets. Scrolling lifts each one off the top, and the BibTeX button turns a sheet over to its citation |
| `/builds` | Eight case studies (`/projects/[slug]`), live GitHub commit matrix | **Ring**: the projects on a turning carousel that the scroll drives |
| `/security` | Method, the defence layers, four deep-dive pillars | **Defence stack**: the request path as glass plates that scrolling pulls apart and walks down. Attack buttons drop a packet through it, and plates for defences that are off on this deployment (from `/api/status`) show dashed and let it through |
| `/contact` | Hardened form (below), optional end-to-end encrypted channel | The form stands up as it arrives |

Press <kbd>`</kbd> anywhere for the terminal (`help`, `roadmap`, `certs`, `security-audit`, `langs ja`, …).

## Languages

English, Español, Français, Deutsch, 日本語 and বাংলা, via `next-intl` with locale-prefixed routes (`/`, `/fr`, `/bn/projects/…`). Japanese and Bengali glyphs come from self-hosted Noto fallbacks.

**Scope, stated plainly:** the whole site is translated: interface, hero, roadmap, labs, credentials, contact, footer, terminal and the long-form narrative (About story, research summaries, case-study write-ups, security pillar text). Key parity and placeholders across the six locales are enforced by `npm run check:i18n`. Names, paper titles, BibTeX and technical terms (CSP, Nmap, PyTorch, …) stay as written. Bengali headlines get looser leading, so vowel signs never run into the next line.

Edit strings in `messages/<locale>.json`; `npm run check:i18n` catches missing keys and broken placeholders.

## Security architecture

| Layer | Implementation |
|---|---|
| CSP | Per-request nonce + `strict-dynamic`, minted in `middleware.ts`; Next stamps it on its own scripts. `<style>` elements need the same nonce (only style attributes may be inline), `base-uri` and `object-src` are `'none'`. Pages therefore render per request (data stays cached at the fetch layer) |
| Headers | HSTS (preload), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy (camera for this origin only; twenty other device features denied outright), COOP `same-origin-allow-popups`, CORP |
| Disclosure | `/.well-known/security.txt` (RFC 9116), regenerated on every deploy so it cannot quietly expire |
| Rate limiting | Upstash Redis token buckets (10 req/min/IP on every API; 3 delivered emails / 10 min); in-memory fallback that evicts its oldest keys rather than resetting. IPs are hashed before use, and come only from the header the platform itself sets (`x-real-ip` on Vercel, `cf-connecting-ip` on Cloudflare), so a forged header cannot pick a fresh bucket; IPv6 is keyed per /64. Mail also has a site-wide cap of 20 per hour; without Upstash the send quotas are per serverless instance |
| Bot check | Cloudflare Turnstile, verified server-side with idempotency keys |
| Form integrity | HMAC-SHA256 signed, single-use form tokens (min age 2.5 s, max 2 h, replay-blocked) |
| Input | Body capped at 16 KB before it is read (Content-Length, then a streamed hard cap; Server Actions at 32 KB) → JSON must be an object → DOMPurify (strip all markup) → NFKC → control-char strip → Zod strict schema → honeypot. Links from GitHub, DataCite and OpenAlex are kept only if they are plain http(s) |
| Origin | Same-origin enforced on `/api/contact` (`Origin` + `Sec-Fetch-Site`); Server Actions get Next's built-in check |
| Supply chain | CI gate on production `npm audit`, CodeQL (`security-extended`), gitleaks secret scan, Dependabot. Next's nested PostCSS is overridden to a patched 8.x |

Every one of these is inspectable live: `/api/status` reports which are active (no secrets), and the **Labs → This site's headers** widget audits the response headers in the browser.

## API

| Route | Runtime | Returns |
|---|---|---|
| `GET /api/status` | edge | Security posture (booleans only) |
| `GET /api/github` | edge | Repos + 26-week commit matrix |
| `GET /api/research[?format=bib]` | edge | Papers (JSON) or all citations as `.bib` |
| `GET /api/contact` | node | A fresh HMAC form token |
| `POST /api/contact` | node | The full contact pipeline (JSON); the site's own form uses the Server Action |

All API routes are rate-limited and send `X-RateLimit-*` / `Retry-After` headers.

## Edit the content

| File | What lives there |
|---|---|
| `lib/site.ts` | Identity, links, story, security pillars, curated research, skill graph |
| `lib/projects.ts` | The eight case studies |
| `lib/education.ts` | Roadmap nodes (facts; text is in `messages/`) |
| `lib/credentials.ts` | Credentials; `status: "earned"` only for things actually held |
| `lib/labs.ts`, `lib/fer.ts` | Lab sample data and logic |
| `lib/proof.ts` | The film's evidence: which artefact, the figure read off it and the detail it was read from (the film's camera work is in `components/sections/Hypermotion.tsx`) |
| `lib/defense.ts` | The security page's layers and attacks, and which layer stops which attack |
| `messages/*.json` | All translated interface text |

## Known, accepted items

- `npm audit` (including dev dependencies) reports a moderate advisory in `minimatch` 10.x, pulled in by typescript-eslint, the linter's parser. Every current typescript-eslint release depends on the affected range and the fix is a new major of `minimatch`, so there is nothing to upgrade to yet (`npm audit fix` would downgrade the parser two majors instead). It is dev-only and never shipped. The CI gate audits production dependencies, which are clean, and Dependabot security updates will raise the fix when it lands.
- `jsdom` is pinned to 26.x (DOMPurify's parser). jsdom 27+ requires an ESM-only package through `require()`, which crashes on Vercel's runtime; CI smoke-tests the build with require(ESM) disabled to catch any regression like this.
- MediaPipe tries to send usage telemetry to Google; the CSP blocks it, so you may see one console message. Nothing about the camera or photo leaves the device.
