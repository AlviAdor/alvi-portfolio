import type { SecurityStatus } from "./types";

/*
 * The layers a request to this site passes on its way to the inbox, in the
 * order it meets them, and the attacks each one exists to stop. Everything
 * here describes code in this repository: next.config.ts and middleware.ts
 * (transport, CSP, headers), app/api/contact/route.ts (origin) and
 * lib/contact.ts (rate limit → Turnstile → form token → sanitise and schema
 * → honeypot → send quota → relay). Layers that depend on configuration are
 * lit from GET /api/status, so the stack never claims a defence that's off.
 */

export type LayerId = "tls" | "csp" | "headers" | "origin" | "rate" | "bot" | "token" | "sanitise" | "quota" | "inbox";

export interface Layer {
  id: LayerId;
  name: string;
  what: string;
}

export const LAYERS: Layer[] = [
  { id: "tls", name: "HTTPS + HSTS", what: "Everything travels encrypted, and browsers are told never to try plain HTTP here: .app domains are HSTS-preloaded, with a two-year header on top." },
  { id: "csp", name: "Content Security Policy", what: "A fresh nonce on every response. Only the site's own scripts and styles carry it, so injected code never runs." },
  { id: "headers", name: "Security headers", what: "No framing, no MIME sniffing, a strict referrer policy, isolated windows and resources, and the powerful browser APIs switched off." },
  { id: "origin", name: "Same-origin check", what: "The contact endpoint only accepts requests whose Origin is this site. Server Actions get the same check from Next.js." },
  { id: "rate", name: "Rate limit", what: "Ten attempts a minute per address. IPv6 is counted per /64, so hopping addresses inside one network doesn't reset it." },
  { id: "bot", name: "Bot check", what: "Cloudflare Turnstile: an invisible challenge that a real browser passes and a script doesn't." },
  { id: "token", name: "Signed form token", what: "The form carries an HMAC-signed, single-use token from the page that served it, valid from 2.5 seconds to 2 hours after loading." },
  { id: "sanitise", name: "Sanitise + schema", what: "DOMPurify strips markup, a strict Zod schema rejects unknown fields and caps lengths, and a hidden honeypot field catches form-filling bots." },
  { id: "quota", name: "Send quota", what: "At most 3 emails per 10 minutes from one address, and 20 an hour from the whole site." },
  { id: "inbox", name: "Inbox", what: "Whatever gets this far arrives as escaped plain text, sent through the mail relay." },
];

export type AttackId = "downgrade" | "xss" | "framing" | "csrf" | "flood" | "bot" | "html" | "spray";

export interface Stop {
  layer: LayerId;
  verb: "Blocked" | "Throttled" | "Capped";
  why: string;
}

export interface Attack {
  id: AttackId;
  name: string;
  /**
   * The layers that can stop it, best first: the first one that's on takes
   * it. (A scripted bot passes the rate limit on its first tries; the rate
   * limit only counts as stopping it when nothing better is on.)
   */
  stops: Stop[];
}

export const ATTACKS: Attack[] = [
  {
    id: "downgrade",
    name: "Downgrade to HTTP",
    stops: [
      { layer: "tls", verb: "Blocked", why: "The browser refuses plain HTTP for this domain, so there's no unencrypted request on the network to read or alter." },
    ],
  },
  {
    id: "xss",
    name: "Inject a script",
    stops: [
      { layer: "csp", verb: "Blocked", why: "The injected <script> doesn't carry this response's nonce, so the browser refuses to run it." },
    ],
  },
  {
    id: "framing",
    name: "Frame the site",
    stops: [
      { layer: "headers", verb: "Blocked", why: "frame-ancestors 'none' and X-Frame-Options: DENY: the browser won't draw this site inside anyone else's page, so there's nothing to overlay and click-jack." },
    ],
  },
  {
    id: "csrf",
    name: "Cross-site form post",
    stops: [
      { layer: "origin", verb: "Blocked", why: "The request comes from another site's page, its Origin header says so, and the endpoint answers 403 before reading the body." },
    ],
  },
  {
    id: "flood",
    name: "Flood the form",
    stops: [
      { layer: "rate", verb: "Throttled", why: "After ten attempts in a minute that address gets 429 Too Many Requests until the window refills." },
    ],
  },
  {
    id: "bot",
    name: "Scripted bot",
    stops: [
      { layer: "bot", verb: "Blocked", why: "The post has no Turnstile token, because only a real browser session earns one." },
      { layer: "token", verb: "Blocked", why: "A script posting directly has no signed token, a reused one is refused as replayed, and anything sent within 2.5 seconds of loading is too fast to be a person." },
      { layer: "rate", verb: "Throttled", why: "Turnstile and form tokens are off on this deployment, so the throttle takes it: ten tries a minute per address, then the send quota caps what reaches the inbox." },
    ],
  },
  {
    id: "html",
    name: "Smuggle HTML in a message",
    stops: [
      { layer: "sanitise", verb: "Blocked", why: "The markup is stripped before anything is checked or stored, and the email is built from escaped text, so nothing renders in the inbox." },
    ],
  },
  {
    id: "spray",
    name: "Spam from many addresses",
    stops: [
      { layer: "quota", verb: "Capped", why: "However many addresses take part, the site sends at most 20 emails an hour in total." },
    ],
  },
];

/** Whether each layer is on, from the live status (null: still checking or unreachable). */
export function layerStates(status: SecurityStatus | null, secure: boolean): Record<LayerId, boolean | null> {
  return {
    tls: secure,
    // set by middleware on every response, whatever the status endpoint says
    csp: true,
    headers: true,
    origin: true,
    rate: true,
    bot: status ? status.turnstile : null,
    token: status ? status.formTokens : null,
    sanitise: true,
    quota: true,
    inbox: status ? status.relay : null,
  };
}

/** Where an attack ends (a layer index) and what stopped it: the first of its stops that's on (unknown counts as off), or the inbox and nothing. */
export function stoppedAt(attack: Attack, on: Record<LayerId, boolean | null>): { at: number; stop: Stop | null } {
  const stop = attack.stops.find((s) => on[s.layer] === true) ?? null;
  return { at: stop ? LAYERS.findIndex((l) => l.id === stop.layer) : LAYERS.length - 1, stop };
}
