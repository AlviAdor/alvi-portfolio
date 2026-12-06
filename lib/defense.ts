import type { SecurityStatus } from "./types";

/*
 * The layers a request to this site passes on its way to the inbox, in the
 * order it meets them, and the attacks each one exists to stop. Everything
 * here describes code in this repository: next.config.ts and middleware.ts
 * (transport, CSP, headers), app/api/contact/route.ts (origin) and
 * lib/contact.ts (rate limit → Turnstile → form token → sanitise and schema
 * → honeypot → send quota → relay). Layers that depend on configuration are
 * lit from GET /api/status, so the stack never claims a defence that's off.
 * The words (layer names, what each does, why it stops an attack) are in
 * messages → defense.layers.<id> and defense.attacks.<id>.
 */

export type LayerId = "tls" | "csp" | "headers" | "origin" | "rate" | "bot" | "token" | "sanitise" | "quota" | "inbox";

export interface Layer {
  id: LayerId;
}

export const LAYERS: Layer[] = [{ id: "tls" }, { id: "csp" }, { id: "headers" }, { id: "origin" }, { id: "rate" }, { id: "bot" }, { id: "token" }, { id: "sanitise" }, { id: "quota" }, { id: "inbox" }];

export type AttackId = "downgrade" | "xss" | "framing" | "csrf" | "flood" | "bot" | "html" | "spray";

export interface Stop {
  layer: LayerId;
  verb: "Blocked" | "Throttled" | "Capped";
}

export interface Attack {
  id: AttackId;
  /**
   * The layers that can stop it, best first: the first one that's on takes
   * it. (A scripted bot passes the rate limit on its first tries; the rate
   * limit only counts as stopping it when nothing better is on.)
   */
  stops: Stop[];
}

export const ATTACKS: Attack[] = [
  { id: "downgrade", stops: [{ layer: "tls", verb: "Blocked" }] },
  { id: "xss", stops: [{ layer: "csp", verb: "Blocked" }] },
  { id: "framing", stops: [{ layer: "headers", verb: "Blocked" }] },
  { id: "csrf", stops: [{ layer: "origin", verb: "Blocked" }] },
  { id: "flood", stops: [{ layer: "rate", verb: "Throttled" }] },
  {
    id: "bot",
    stops: [
      { layer: "bot", verb: "Blocked" },
      { layer: "token", verb: "Blocked" },
      { layer: "rate", verb: "Throttled" },
    ],
  },
  { id: "html", stops: [{ layer: "sanitise", verb: "Blocked" }] },
  { id: "spray", stops: [{ layer: "quota", verb: "Capped" }] },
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
