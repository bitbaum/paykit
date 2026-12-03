/**
 * What an app sells, as data: three cards, prices in CHF, one allowance line,
 * features and a "Models" row. `definePlans` checks it once at startup so a
 * page can never say "unlimited" or show a token count, whichever app wrote
 * the words.
 */
export type PlanId = "free" | "paid" | "org";
export type BillingPeriod = "month" | "year";
export type PlanCardCopy = {
    name: string;
    /** One short line under the name. */
    tagline?: string;
    /** What is included, in words a person counts in: "CHF 4 of AI use every month". */
    allowance?: string;
    features: string[];
    /** The "Models" row: the models in words ("Standard model"), never token counts. */
    models: string;
};
export type PlansConfig = {
    /** Master switch. `false`: the paid button reads "Coming soon, get notified". */
    salesEnabled: boolean;
    free: PlanCardCopy;
    paid: PlanCardCopy & {
        /** Whole or fractional CHF for one month / one year. */
        monthlyChf: number;
        yearlyChf: number;
        /** What the provider calls the thing sold. Bitcoin: the OrangeCat product id. */
        providerRefs?: {
            bitcoin?: string;
            card?: string;
        };
    };
    org: PlanCardCopy & {
        /** Where "Contact us" goes: a `mailto:` or a page. */
        contactHref: string;
    };
    /** Whether a Bitcoin pass is offered (adds the "does not renew by itself" line). Default true. */
    bitcoin?: boolean;
};
export declare const FORBIDDEN_WORDS: RegExp;
/** Returns the config unchanged when it is honest, throws naming the problem when it is not. */
export declare function definePlans(config: PlansConfig): PlansConfig;
/** The saving of paying yearly, from the two prices. Null when there is none: nothing is claimed. */
export declare function yearlySaving(monthlyChf: number, yearlyChf: number): {
    chf: number;
    percent: number;
} | null;
export declare function formatChf(amount: number, locale?: string): string;
