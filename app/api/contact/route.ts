import { NextResponse } from "next/server";
import { submitContact } from "@/lib/contact";
import { issueFormToken } from "@/lib/security/form-token";
import { rateHeaders, rateLimit } from "@/lib/security/rate-limit";
import { clientIp, isSameOrigin } from "@/lib/security/request";

/*
 * JSON contact endpoint (Node runtime: DOMPurify needs jsdom).
 *   GET  → a fresh HMAC form token (rate-limited)
 *   POST → the full hardened pipeline in lib/contact.ts
 * The site's own form uses the Server Action; this exists for non-React clients.
 */
export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };

/** Largest body accepted: four fields, a form token and a Turnstile token fit in well under this. */
const MAX_BODY_BYTES = 16_000;

/**
 * Reads at most `limit` bytes. A declared Content-Length over the limit is
 * refused before anything is read, and a body without one (chunked) is cut
 * off as soon as it passes the limit, so an oversized request never sits in
 * memory whole.
 */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function GET(request: Request) {
  if (!isSameOrigin(request.headers, request.url)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403, headers: noStore });
  const limit = await rateLimit("contact", clientIp(request.headers));
  if (!limit.success) return NextResponse.json({ ok: false, error: "rate-limited" }, { status: 429, headers: { ...noStore, ...rateHeaders(limit) } });
  return NextResponse.json({ ok: true, token: await issueFormToken() }, { headers: { ...noStore, ...rateHeaders(limit) } });
}

interface ContactRequestBody {
  name?: unknown;
  email?: unknown;
  company?: unknown;
  message?: unknown;
  website?: unknown;
  formToken?: unknown;
  turnstileToken?: unknown;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers, request.url)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403, headers: noStore });
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 415, headers: noStore });
  }
  const raw = await readCapped(request, MAX_BODY_BYTES);
  if (raw === null) return NextResponse.json({ ok: false, error: "invalid" }, { status: 413, headers: noStore });

  let body: ContactRequestBody;
  try {
    const parsed: unknown = JSON.parse(raw);
    // `null`, arrays and bare strings parse fine but are not a submission
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new TypeError("not an object");
    body = parsed as ContactRequestBody;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400, headers: noStore });
  }

  const result = await submitContact({
    fields: { name: body.name, email: body.email, company: body.company, message: body.message },
    website: body.website,
    formToken: body.formToken,
    turnstileToken: body.turnstileToken,
    ip: clientIp(request.headers),
  });

  const status = result.ok
    ? 200
    : ({ "rate-limited": 429, "bot-check": 403, "token-expired": 409, "token-invalid": 403, invalid: 422, "not-configured": 503, delivery: 502, forbidden: 403 } as const)[result.error];
  return NextResponse.json(result, { status, headers: noStore });
}
