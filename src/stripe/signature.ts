import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Stripe's webhook signature.
 *
 *   Stripe-Signature: t=<unix seconds>,v1=<hex>[,v1=<hex>][,v0=…]
 *   v1 = HMAC-SHA-256(endpoint secret, `${t}.${rawBody}`)
 *
 * More than one `v1` arrives while an endpoint's secret is being rolled; any
 * one of them matching is enough. Other schemes (`v0`) are ignored. The
 * timestamp is signed, so a captured delivery cannot be replayed outside the
 * tolerance. Source: https://docs.stripe.com/webhooks#verify-manually
 */
export const STRIPE_SIGNATURE_HEADER = "stripe-signature";
export const STRIPE_TOLERANCE_SECONDS = 300;

export type StripeSignatureFailure =
  | "malformed_header"
  | "unknown_scheme"
  | "timestamp_outside_tolerance"
  | "signature_mismatch";

export type StripeSignatureResult = { valid: true } | { valid: false; reason: StripeSignatureFailure };

function parse(header: string): { timestamp: number; signatures: string[] } | null {
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (!key || !value) continue;
    if (key === "t") {
      if (!/^\d+$/.test(value)) return null;
      const seconds = Number(value);
      if (!Number.isSafeInteger(seconds) || seconds <= 0) return null;
      timestamp = seconds;
    } else if (key === "v1") {
      signatures.push(value);
    }
  }
  return timestamp === null ? null : { timestamp, signatures };
}

function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length || !/^[0-9a-f]+$/i.test(a)) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

export function signStripePayload(rawBody: string, secret: string, now: Date = new Date()): string {
  const t = Math.floor(now.getTime() / 1000);
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex")}`;
}

export function verifyStripeSignature(
  rawBody: string,
  secret: string,
  header: string | null | undefined,
  opts: { toleranceSeconds?: number; now?: Date } = {},
): StripeSignatureResult {
  if (!header) return { valid: false, reason: "malformed_header" };
  const parsed = parse(header);
  if (!parsed) return { valid: false, reason: "malformed_header" };
  if (!parsed.signatures.length) return { valid: false, reason: "unknown_scheme" };

  const tolerance = opts.toleranceSeconds ?? STRIPE_TOLERANCE_SECONDS;
  const nowSeconds = Math.floor((opts.now ?? new Date()).getTime() / 1000);
  if (Math.abs(nowSeconds - parsed.timestamp) > tolerance) {
    return { valid: false, reason: "timestamp_outside_tolerance" };
  }

  const expected = createHmac("sha256", secret).update(`${parsed.timestamp}.${rawBody}`).digest("hex");
  return parsed.signatures.some((candidate) => sameHex(candidate, expected))
    ? { valid: true }
    : { valid: false, reason: "signature_mismatch" };
}
