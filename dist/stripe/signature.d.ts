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
export declare const STRIPE_SIGNATURE_HEADER = "stripe-signature";
export declare const STRIPE_TOLERANCE_SECONDS = 300;
export type StripeSignatureFailure = "malformed_header" | "unknown_scheme" | "timestamp_outside_tolerance" | "signature_mismatch";
export type StripeSignatureResult = {
    valid: true;
} | {
    valid: false;
    reason: StripeSignatureFailure;
};
export declare function signStripePayload(rawBody: string, secret: string, now?: Date): string;
export declare function verifyStripeSignature(rawBody: string, secret: string, header: string | null | undefined, opts?: {
    toleranceSeconds?: number;
    now?: Date;
}): StripeSignatureResult;
