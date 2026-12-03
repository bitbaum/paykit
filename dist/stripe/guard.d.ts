import type { PaymentProvider } from "../checkout/types.js";
import { type StripeConfig } from "./provider.js";
/** A live Stripe key was given while only test mode is allowed. */
export declare class StripeLiveKeyRefusedError extends Error {
    constructor();
}
/** True when `key` is a Stripe test-mode secret or restricted key. */
export declare function isStripeTestKey(key: string | undefined): boolean;
/**
 * Stripe, in test mode only, and only when asked for.
 *
 * - `STRIPE_TEST_ONLY` is not exactly `1`: returns null. Card and TWINT stay off.
 * - It is `1` and there is no key: returns null.
 * - It is `1` and the key is not a test key: throws `StripeLiveKeyRefusedError`,
 *   whatever else is configured. A live key never reaches `stripeProvider`.
 *
 * Test mode moves no real money. Going live is a deliberate change to this
 * guard in a later release, not a setting.
 */
export declare function stripeTestOnlyProvider(config: StripeConfig, env?: Record<string, string | undefined>): PaymentProvider | null;
