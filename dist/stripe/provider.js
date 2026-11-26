import { readHeader } from "../checkout/types.js";
import { STRIPE_SIGNATURE_HEADER, verifyStripeSignature } from "./signature.js";
export const STRIPE_PROVIDER_ID = "stripe";
/** The session finished; paid at once unless `payment_status` says otherwise. */
export const STRIPE_COMPLETED_EVENT = "checkout.session.completed";
/** A method that confirms later (a bank debit) has now paid. */
export const STRIPE_ASYNC_PAID_EVENT = "checkout.session.async_payment_succeeded";
export class StripeError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.name = "StripeError";
        this.status = status;
    }
}
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** A session's two fields as one state. Paid is `payment_status`, not `status`: a completed session may still wait for money. */
function toState(session) {
    if (session.payment_status === "paid")
        return "paid";
    if (session.status === "expired")
        return "expired";
    return "pending";
}
const isoFromUnix = (seconds) => typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : null;
export function stripeProvider(config) {
    const baseUrl = (config.baseUrl ?? "https://api.stripe.com").replace(/\/+$/, "");
    const doFetch = config.fetch ?? fetch;
    const now = config.now ?? (() => new Date());
    const timeoutMs = config.timeoutMs ?? 15_000;
    /** Stripe takes form fields and answers JSON; an error carries `error.message`, written for the caller. */
    async function call(path, init) {
        if (!config.secretKey)
            throw new StripeError("No Stripe key is configured.", 0);
        const response = await doFetch(`${baseUrl}${path}`, {
            method: init.method,
            headers: {
                authorization: `Bearer ${config.secretKey}`,
                ...(init.form ? { "content-type": "application/x-www-form-urlencoded" } : {}),
            },
            ...(init.form ? { body: init.form.toString() } : {}),
            signal: AbortSignal.timeout(timeoutMs),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || !isRecord(body)) {
            const error = isRecord(body) ? body.error : null;
            const message = isRecord(error) && typeof error.message === "string" ? error.message : `Stripe answered ${response.status}`;
            throw new StripeError(message, response.status);
        }
        return body;
    }
    return {
        id: STRIPE_PROVIDER_ID,
        async createCheckout({ plan, reference }) {
            if (!Number.isInteger(plan.price.amount) || plan.price.amount <= 0 || !/^[A-Za-z]{3}$/.test(plan.price.currency)) {
                throw new StripeError("A Stripe plan is priced in a whole number of the currency's smallest unit.", 0);
            }
            const form = new URLSearchParams();
            form.set("mode", "payment");
            if (config.sendReference !== false)
                form.set("client_reference_id", reference);
            form.set("success_url", config.successUrl);
            form.set("cancel_url", config.cancelUrl);
            form.set("metadata[plan_id]", plan.id);
            form.set("line_items[0][quantity]", "1");
            if (/^price_/.test(plan.providerRef)) {
                form.set("line_items[0][price]", plan.providerRef);
            }
            else {
                form.set("line_items[0][price_data][currency]", plan.price.currency.toLowerCase());
                form.set("line_items[0][price_data][unit_amount]", String(plan.price.amount));
                form.set("line_items[0][price_data][product_data][name]", config.productName?.(plan) ?? plan.id);
            }
            if (config.locale)
                form.set("locale", config.locale);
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
        async status(checkout) {
            const session = await call(`/v1/checkout/sessions/${encodeURIComponent(checkout.id)}`, { method: "GET" });
            const state = toState(session);
            // Stripe does not put the moment of payment on the session; the app's
            // own clock at settlement is the record, as it is for a webhook.
            return { state, paidAt: state === "paid" ? now().toISOString() : null };
        },
        verifyWebhook(rawBody, headers) {
            if (!config.webhookSecret)
                return { ok: false, reason: "no_webhook_secret" };
            const verdict = verifyStripeSignature(rawBody, config.webhookSecret, readHeader(headers, STRIPE_SIGNATURE_HEADER), { now: now() });
            if (!verdict.valid)
                return { ok: false, reason: verdict.reason };
            let payload;
            try {
                payload = JSON.parse(rawBody);
            }
            catch {
                return { ok: false, reason: "malformed_body" };
            }
            if (!isRecord(payload))
                return { ok: false, reason: "malformed_body" };
            // Authentic, and about something else: acknowledged, nothing to do.
            if (payload.type !== STRIPE_COMPLETED_EVENT && payload.type !== STRIPE_ASYNC_PAID_EVENT)
                return { ok: true, event: null };
            const session = isRecord(payload.data) ? payload.data.object : null;
            if (!isRecord(session) || typeof session.id !== "string" || !session.id)
                return { ok: false, reason: "malformed_body" };
            // Completed but not yet paid (a method that confirms later): the
            // async event follows when the money is there.
            if (session.payment_status !== "paid")
                return { ok: true, event: null };
            const total = session.amount_total;
            const currency = session.currency;
            return {
                ok: true,
                event: {
                    provider: STRIPE_PROVIDER_ID,
                    externalId: session.id,
                    amount: typeof total === "number" && Number.isInteger(total) && typeof currency === "string"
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
