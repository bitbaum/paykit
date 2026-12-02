import type { Checkout, PaymentProvider } from "../checkout/types.js";
import type { BillingPeriod, PlansConfig } from "./config.js";
/** How a person pays. Card and TWINT both go to the Stripe provider's hosted page. */
export type PayMethod = "bitcoin" | "card" | "twint";
export type CheckoutProviders = {
    /** `orangeCatProvider(...)`: the pay link. */
    bitcoin: PaymentProvider;
    /** `stripeTestOnlyProvider(...)`; null/absent while Stripe is off. */
    card?: PaymentProvider | null;
};
/** Which methods this server can start, for the screen that asks. */
export declare function availableMethods(providers: CheckoutProviders): PayMethod[];
/**
 * Screen 3's thing to pay: a checkout at the right provider.
 * `chfToSats` is the app's own rate source; Bitcoin is priced in whole SAT, cards in rappen.
 */
export declare function startPlanCheckout(input: {
    config: PlansConfig;
    providers: CheckoutProviders;
    method: PayMethod;
    period: BillingPeriod;
    /** The buyer in the app's own terms. */
    reference: string;
    chfToSats: (chf: number) => Promise<number>;
}): Promise<Checkout>;
