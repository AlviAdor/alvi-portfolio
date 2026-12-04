/*
 * Request helpers shared by route handlers, the Server Action and middleware.
 * Edge-compatible: Web Crypto + Headers only.
 */

/**
 * The client IP that rate limits are keyed on. Only a header the hosting
 * platform sets itself can be trusted, and which one that is depends on the
 * platform:
 *   - Vercel overwrites `x-real-ip` / `x-forwarded-for`, but passes a
 *     client-sent `cf-connecting-ip` straight through. Reading that header
 *     first let anyone dodge every limit with a fresh fake value per request.
 *   - Cloudflare sets `cf-connecting-ip`.
 *   - Anywhere else these are plain client-controlled headers unless a proxy
 *     you run rewrites them: set TRUST_PROXY_HEADERS=1 only behind one.
 * With no trustworthy source every client shares one bucket, which is strict
 * but never lets a client pick its own.
 */
export function clientIp(headers: Headers): string {
  const first = (value: string | null) => value?.split(",")[0]?.trim() || null;
  let ip: string | null = null;
  if (process.env.VERCEL || process.env.VERCEL_REGION) {
    ip = first(headers.get("x-real-ip")) ?? first(headers.get("x-vercel-forwarded-for")) ?? first(headers.get("x-forwarded-for"));
  } else if (process.env.CF_PAGES || process.env.WORKERS_CI) {
    ip = first(headers.get("cf-connecting-ip"));
  } else if (process.env.TRUST_PROXY_HEADERS === "1") {
    ip = first(headers.get("x-real-ip")) ?? first(headers.get("x-forwarded-for"));
  }
  return ip ? limitKeyFor(ip) : "0.0.0.0";
}

/**
 * IPv4 addresses are used as they are. An IPv6 host is usually given a whole
 * /64 (2^64 addresses), so keying on the full address would hand anyone with
 * a cheap server a fresh bucket per request: IPv6 is keyed on its /64.
 */
function limitKeyFor(ip: string): string {
  if (!ip.includes(":")) return ip;
  const v4mapped = ip.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (v4mapped?.[1]) return v4mapped[1];
  const [head = "", tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  // expand "::" so the first four groups are the real network prefix
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => g || "0").join(":")}::/64`;
}

/**
 * Same-origin check for state-changing requests. Browsers always send `Origin`
 * on POST and `Sec-Fetch-Site` on modern engines; a cross-site form or fetch
 * fails here before any work is done.
 */
export function isSameOrigin(headers: Headers, requestUrl: string): boolean {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = headers.get("origin");
  if (!origin) return site === "same-origin" || site === "none";
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? new URL(requestUrl).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Third-party data (GitHub, DataCite, OpenAlex) can carry any string where a
 * URL is expected. Only absolute http(s) URLs are kept, so a `javascript:` or
 * `data:` value can never reach an href.
 */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const encoder = new TextEncoder();

export function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]!);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Rate-limit keys are SHA-256(salt ‖ ip), never the raw address, so the
 * limiter store never holds personal data.
 */
export async function anonymize(identifier: string): Promise<string> {
  const salt = process.env.FORM_TOKEN_SECRET ?? "aa-portfolio";
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`${salt}:${identifier}`));
  return toBase64Url(digest).slice(0, 22);
}
