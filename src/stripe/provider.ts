import { readHeader } from "../checkout/types.js";
import type {
  Checkout,
  CheckoutInput,
  CheckoutState,
  CheckoutStatus,
  HeaderBag,
  PaymentProvider,
  WebhookResult,
} from "../checkout/types.js";
import { STRIPE_SIGNATURE_HEADER, verifyStripeSignature } from "./signature.js";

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

export const STRIPE_PROVIDER_ID = "stripe";
/** The session finished; paid at once unless `payment_status` says otherwise. */
export const STRIPE_COMPLETED_EVENT = "checkout.session.completed";
/** A method that confirms later (a bank debit) has now paid. */
export const STRIPE_ASYNC_PAID_EVENT = "checkout.session.async_payment_succeeded";

export class StripeError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "StripeError";
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A session's two fields as one state. Paid is `payment_status`, not `status`: a completed session may still wait for money. */
function toState(session: Record<string, unknown>): CheckoutState {
  if (session.payment_status === "paid") return "paid";
  if (session.status === "expired") return "expired";
  return "pending";
}

const isoFromUnix = (seconds: unknown): string | null =>
  typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : null;

export function stripeProvider(config: StripeConfig): PaymentProvider {
  const baseUrl = (config.baseUrl ?? "https://api.stripe.com").replace(/\/+$/, "");
  const doFetch = config.fetch ?? fetch;
  const now = config.now ?? (() => new Date());
  const timeoutMs = config.timeoutMs ?? 15_000;

  /** Stripe takes form fields and answers JSON; an error carries `error.message`, written for the caller. */
  async function call(path: string, init: { method: "GET" | "POST"; form?: URLSearchParams }): Promise<Record<string, unknown>> {
    if (!config.secretKey) throw new StripeError("No Stripe key is configured.", 0);
    const response = await doFetch(`${baseUrl}${path}`, {
      method: init.method,
      headers: {
        authorization: `Bearer ${config.secretKey}`,
        ...(init.form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      },
      ...(init.form ? { body: init.form.toString() } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok || !isRecord(body)) {
      const error = isRecord(body) ? body.error : null;
      const message = isRecord(error) && typeof error.message === "string" ? error.message : `Stripe answered ${response.status}`;
      throw new StripeError(message, response.status);
    }
    return body;
  }

  return {
    id: STRIPE_PROVIDER_ID,

    async createCheckout({ plan, reference }: CheckoutInput): Promise<Checkout> {
      if (!Number.isInteger(plan.price.amount) || plan.price.amount <= 0 || !/^[A-Za-z]{3}$/.test(plan.price.currency)) {
        throw new StripeError("A Stripe plan is priced in a whole number of the currency's smallest unit.", 0);
      }
      const form = new URLSearchParams();
      form.set("mode", "payment");
      if (config.sendReference !== false) form.set("client_reference_id", reference);
      form.set("success_url", config.successUrl);
      form.set("cancel_url", config.cancelUrl);
      form.set("metadata[plan_id]", plan.id);
      form.set("line_items[0][quantity]", "1");
      if (/^price_/.test(plan.providerRef)) {
        form.set("line_items[0][price]", plan.providerRef);
      } else {
        form.set("line_items[0][price_data][currency]", plan.price.currency.toLowerCase());
        form.set("line_items[0][price_data][unit_amount]", String(plan.price.amount));
        form.set("line_items[0][price_data][product_data][name]", config.productName?.(plan) ?? plan.id);
      }
      if (config.locale) form.set("locale", config.locale);

      const session = await call("/v1/checkout/sessions", { method: "POST", form });
      if (typeof session.id !== "string" || typeof session.url !== "string") {
        throw new StripeError("Stripe returned no payment page.", 502);
      }
      return {
        provider: STRIPE_PROVIDER_ID,
        id: session.id,
        reference,
        planId: plan.id,
        amount: { amount: plan.price.amount, currency: plan.price.currency.toUpperCase() },
        // Hosted: there is nothing to draw, only somewhere to send the buyer.
        payUrl: session.url,
        expiresAt: isoFromUnix(session.expires_at),
      };
    },

    async status(checkout): Promise<CheckoutStatus> {
      const session = await call(`/v1/checkout/sessions/${encodeURIComponent(checkout.id)}`, { method: "GET" });
      const state = toState(session);
      // Stripe does not put the moment of payment on the session; the app's
      // own clock at settlement is the record, as it is for a webhook.
      return { state, paidAt: state === "paid" ? now().toISOString() : null };
    },

    verifyWebhook(rawBody: string, headers: HeaderBag): WebhookResult {
      if (!config.webhookSecret) return { ok: false, reason: "no_webhook_secret" };
      const verdict = verifyStripeSignature(rawBody, config.webhookSecret, readHeader(headers, STRIPE_SIGNATURE_HEADER), { now: now() });
      if (!verdict.valid) return { ok: false, reason: verdict.reason };

      let payload: unknown;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        return { ok: false, reason: "malformed_body" };
      }
      if (!isRecord(payload)) return { ok: false, reason: "malformed_body" };
      // Authentic, and about something else: acknowledged, nothing to do.
      if (payload.type !== STRIPE_COMPLETED_EVENT && payload.type !== STRIPE_ASYNC_PAID_EVENT) return { ok: true, event: null };

      const session = isRecord(payload.data) ? payload.data.object : null;
      if (!isRecord(session) || typeof session.id !== "string" || !session.id) return { ok: false, reason: "malformed_body" };
      // Completed but not yet paid (a method that confirms later): the
      // async event follows when the money is there.
      if (session.payment_status !== "paid") return { ok: true, event: null };

      const total = session.amount_total;
      const currency = session.currency;
      return {
        ok: true,
        event: {
          provider: STRIPE_PROVIDER_ID,
          externalId: session.id,
          amount:
            typeof total === "number" && Number.isInteger(total) && typeof currency === "string"
              ? { amount: total, currency: currency.toUpperCase() }
              : null,
          // The session does not restate the price id; what was bought comes from the stored checkout.
          providerRef: null,
          eventId: typeof payload.id === "string" ? payload.id : null,
        },
      };
    },
  };
}
