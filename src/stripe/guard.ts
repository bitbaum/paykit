import type { PaymentProvider } from "../checkout/types.js";
import { stripeProvider, type StripeConfig } from "./provider.js";

/** A live Stripe key was given while only test mode is allowed. */
export class StripeLiveKeyRefusedError extends Error {
  constructor() {
    super(
      "Refusing a live Stripe key: this build takes test-mode keys (sk_test_, rk_test_) only.",
    );
    this.name = "StripeLiveKeyRefusedError";
  }
}

const TEST_KEY = /^(sk|rk)_test_[A-Za-z0-9]+$/;

/** True when `key` is a Stripe test-mode secret or restricted key. */
export function isStripeTestKey(key: string | undefined): boolean {
  return typeof key === "string" && TEST_KEY.test(key);
}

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
export function stripeTestOnlyProvider(
  config: StripeConfig,
  env: Record<string, string | undefined> = process.env,
): PaymentProvider | null {
  if (env.STRIPE_TEST_ONLY !== "1") return null;
  if (!config.secretKey) return null;
  if (!isStripeTestKey(config.secretKey)) throw new StripeLiveKeyRefusedError();
  return stripeProvider(config);
}
