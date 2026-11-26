import type { CheckoutInput, PaymentProvider } from "../checkout/types.js";
/**
 * Cards, TWINT and wallets through a Stripe account.
 *
 * The seller has a Stripe account. This asks Stripe for a Checkout Session:
 * a payment page Stripe hosts, where the buyer picks a way to pay. The money
 * goes from the buyer to the seller's Stripe balance and on to their bank;
 * neither the app nor this package ever holds it, and no card number ever
 * reaches the app.
 *
 * WHICH WAYS TO PAY ARE OFFERED is the seller's Stripe Dashboard, not this
 * code: no `payment_method_types` is sent, so Stripe shows every method the
 * account has switched on that fits the currency. A seller in Switzerland
 * who enables TWINT and prices in CHF gets TWINT on the page without a
 * release (https://docs.stripe.com/payments/twint: CHF only, at most
 * 5000.00 CHF a payment).
 *
 * It is one payment (`mode=payment`), never a subscription: what is sold is
 * a pass, and a pass does not renew by itself.
 *
 * Three things follow, and the app has to know them:
 *
 * - THE PRICE. `plan.price.amount` is in the currency's smallest unit (1200
 *   is CHF 12.00) and is sent as stated. When `plan.providerRef` is a Stripe
 *   Price id (`price_…`) that price is charged instead, and
 *   `applySettlement` still checks what arrived against the stored amount.
 * - THE WAY BACK. `successUrl` and `cancelUrl` are the app's pages. Stripe
 *   replaces the literal `{CHECKOUT_SESSION_ID}` in either with the
 *   session's id, which is this checkout's `id`.
 * - THE BUYER. `reference` is sent as `client_reference_id`, so the payment
 *   can be found in the Dashboard, unless `sendReference` is false: an app
 *   that tells its payment processor nothing about its accounts turns it
 *   off. A settlement is matched through the checkout the app stored either
 *   way, never through what the event says.
 *
 * No Stripe SDK: three HTTPS calls and one HMAC, so the package stays
 * without dependencies.
 */
export type StripeConfig = {
    /** A secret or restricted key (`sk_…`, `rk_…`) that may write and read Checkout Sessions. */
    secretKey?: string;
    /** The `whsec_…` secret of the webhook endpoint. Without it `verifyWebhook` refuses everything. */
    webhookSecret?: string;
    /** Where Stripe sends the buyer after paying. May contain `{CHECKOUT_SESSION_ID}`. */
    successUrl: string;
    /** Where Stripe sends a buyer who backs out. May contain `{CHECKOUT_SESSION_ID}`. */
    cancelUrl: string;
    /** What the line on Stripe's page is called. Default: the plan's id. */
    productName?: (plan: CheckoutInput["plan"]) => string;
    /** Send the app's `reference` to Stripe as `client_reference_id`. Default true. */
    sendReference?: boolean;
    /** Stripe's page in this language (`de`, `fr`, `it`, `en`, …). Default: Stripe decides from the browser. */
    locale?: string;
    /** Default `https://api.stripe.com`. */
    baseUrl?: string;
    fetch?: typeof fetch;
    /** For tests. */
    now?: () => Date;
    timeoutMs?: number;
};
export declare const STRIPE_PROVIDER_ID = "stripe";
/** The session finished; paid at once unless `payment_status` says otherwise. */
export declare const STRIPE_COMPLETED_EVENT = "checkout.session.completed";
/** A method that confirms later (a bank debit) has now paid. */
export declare const STRIPE_ASYNC_PAID_EVENT = "checkout.session.async_payment_succeeded";
export declare class StripeError extends Error {
    readonly status: number;
    constructor(message: string, status: number);
}
export declare function stripeProvider(config: StripeConfig): PaymentProvider;
