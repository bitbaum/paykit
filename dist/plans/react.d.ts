import type { PayMethod } from "./checkout.js";
import type { BillingPeriod, PlanId, PlansConfig } from "./config.js";
/**
 * The plans screen: up to three cards (Free, a paid plan, Organisations), a
 * yearly toggle that starts ON, one button per card, and three trust lines.
 * On a phone the paid card comes first.
 *
 * Words are `labels` so an app can translate them. Colours are CSS variables
 * with neutral fallbacks; Bitcoin orange is not used here.
 */
export type PlansLabels = {
    monthly: string;
    yearly: string;
    save: (percent: number, chf: string) => string;
    perMonth: string;
    perMonthBilledYearly: (yearly: string) => string;
    free: string;
    custom: string;
    models: string;
    startFree: string;
    getPlan: (name: string) => string;
    comingSoon: string;
    contactUs: string;
    notifyPlaceholder: string;
    notifySubmit: string;
    notifyThanks: string;
    notifyInvalid: string;
    recommended: string;
    currentPlan: string;
    ownKeyLink: string;
    trustPrices: string;
    trustHosting: string;
    trustNoRenew: string;
};
export declare const DEFAULT_PLANS_LABELS: PlansLabels;
export type PlansScreenProps = {
    config: PlansConfig;
    /** The person picked a card's button. Not called for "Coming soon" or "Contact us". */
    onChoose: (choice: {
        plan: "free" | "paid";
        period: BillingPeriod;
    }) => void;
    /** Collect an email while `salesEnabled` is false. Throw to show the error state. */
    onNotify?: (email: string) => Promise<void>;
    /** Show "Use your own API key" under the cards; called when it is tapped. */
    onOpenOwnKey?: () => void;
    /** The person's current plan. A free plan hides the own-key link: own keys are for paid plans. */
    currentPlan?: PlanId;
    locale?: string;
    labels?: Partial<PlansLabels>;
};
export declare function PlansScreen(props: PlansScreenProps): import("react").JSX.Element;
export type CheckoutLabels = {
    title: string;
    bitcoin: string;
    card: string;
    twint: string;
    bitcoinNote: string;
    testMode: string;
    working: string;
    failed: string;
    cancel: string;
};
export declare const DEFAULT_CHECKOUT_LABELS: CheckoutLabels;
export type CheckoutSheetProps = {
    summary: string;
    methods: PayMethod[];
    /** Start the checkout on the server; answer with the page to pay on (screen 3). */
    onPay: (method: PayMethod) => Promise<string>;
    /** Go to the pay page. Default: `window.location.assign`. */
    navigate?: (url: string) => void;
    onClose?: () => void;
    /** Card and TWINT run on Stripe test keys: say so. */
    testMode?: boolean;
    labels?: Partial<CheckoutLabels>;
};
export declare function CheckoutSheet(props: CheckoutSheetProps): import("react").JSX.Element;
export type OwnKeyVendor = {
    id: string;
    label: string;
    keyUrl?: string;
};
export type OwnKeyLabels = {
    title: string;
    provider: string;
    keyField: string;
    save: string;
    remove: string;
    close: string;
    saved: (last4: string) => string;
    privacy: string;
    skipsAllowance: string;
    failed: string;
};
export declare const DEFAULT_OWNKEY_LABELS: OwnKeyLabels;
export type OwnKeySheetProps = {
    vendors: OwnKeyVendor[];
    /** What is already saved: only the last four characters ever come back. */
    saved?: {
        vendor: string;
        last4: string;
    } | null;
    /** Server call: seal and store. Answer `{ last4 }`, or throw. The key is not kept here afterwards. */
    onSave: (input: {
        vendor: string;
        key: string;
    }) => Promise<{
        last4: string;
    }>;
    onRemove?: () => Promise<void>;
    onClose: () => void;
    labels?: Partial<OwnKeyLabels>;
};
export declare function OwnKeySheet(props: OwnKeySheetProps): import("react").JSX.Element;
