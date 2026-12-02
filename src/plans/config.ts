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
    providerRefs?: { bitcoin?: string; card?: string };
  };
  org: PlanCardCopy & {
    /** Where "Contact us" goes: a `mailto:` or a page. */
    contactHref: string;
  };
  /** Whether a Bitcoin pass is offered (adds the "does not renew by itself" line). Default true. */
  bitcoin?: boolean;
};

export const FORBIDDEN_WORDS =
  /unlimited|unbegrenzt|illimit|illimitat|sin límite|\btokens?\b|\bjetons?\b/i;

function textsOf(card: PlanCardCopy): string[] {
  return [
    card.name,
    card.tagline,
    card.allowance,
    card.models,
    ...card.features,
  ].filter((t): t is string => typeof t === "string");
}

/** Returns the config unchanged when it is honest, throws naming the problem when it is not. */
export function definePlans(config: PlansConfig): PlansConfig {
  for (const [id, card] of [
    ["free", config.free],
    ["paid", config.paid],
    ["org", config.org],
  ] as const) {
    if (!card.name.trim()) throw new Error(`The ${id} card needs a name.`);
    if (!card.models.trim())
      throw new Error(`The ${id} card needs a "Models" row.`);
    for (const text of textsOf(card)) {
      if (FORBIDDEN_WORDS.test(text)) {
        throw new Error(
          `The ${id} card says "${text}": plans never say "unlimited" or count tokens.`,
        );
      }
    }
  }
  const { monthlyChf, yearlyChf } = config.paid;
  if (!(monthlyChf > 0) || !(yearlyChf > 0))
    throw new Error("Paid prices must be above zero.");
  if (yearlyChf > monthlyChf * 12) {
    throw new Error(
      "The yearly price is higher than twelve months: that is not a yearly price.",
    );
  }
  if (!config.org.contactHref)
    throw new Error("The Organisations card needs a contactHref.");
  return config;
}

/** The saving of paying yearly, from the two prices. Null when there is none: nothing is claimed. */
export function yearlySaving(
  monthlyChf: number,
  yearlyChf: number,
): { chf: number; percent: number } | null {
  const chf = Math.round((monthlyChf * 12 - yearlyChf) * 100) / 100;
  if (chf <= 0) return null;
  // Rounded DOWN: never claim more than the arithmetic gives.
  const percent = Math.floor((chf / (monthlyChf * 12)) * 100);
  return { chf, percent };
}

export function formatChf(amount: number, locale = "en"): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CHF",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
