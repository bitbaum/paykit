/**
 * What an app sells, as data: three cards, prices in CHF, one allowance line,
 * features and a "Models" row. `definePlans` checks it once at startup so a
 * page can never say "unlimited" or show a token count, whichever app wrote
 * the words.
 */
export const FORBIDDEN_WORDS = /unlimited|unbegrenzt|illimit|illimitat|sin límite|\btokens?\b|\bjetons?\b/i;
function textsOf(card) {
    return [
        card.name,
        card.tagline,
        card.allowance,
        card.models,
        ...card.features,
    ].filter((t) => typeof t === "string");
}
/** Returns the config unchanged when it is honest, throws naming the problem when it is not. */
export function definePlans(config) {
    for (const [id, card] of [
        ["free", config.free],
        ["paid", config.paid],
        ["org", config.org],
    ]) {
        if (!card.name.trim())
            throw new Error(`The ${id} card needs a name.`);
        if (!card.models.trim())
            throw new Error(`The ${id} card needs a "Models" row.`);
        for (const text of textsOf(card)) {
            if (FORBIDDEN_WORDS.test(text)) {
                throw new Error(`The ${id} card says "${text}": plans never say "unlimited" or count tokens.`);
            }
        }
    }
    const { monthlyChf, yearlyChf } = config.paid;
    if (!(monthlyChf > 0) || !(yearlyChf > 0))
        throw new Error("Paid prices must be above zero.");
    if (yearlyChf > monthlyChf * 12) {
        throw new Error("The yearly price is higher than twelve months: that is not a yearly price.");
    }
    if (!config.org.contactHref)
        throw new Error("The Organisations card needs a contactHref.");
    return config;
}
/** The saving of paying yearly, from the two prices. Null when there is none: nothing is claimed. */
export function yearlySaving(monthlyChf, yearlyChf) {
    const chf = Math.round((monthlyChf * 12 - yearlyChf) * 100) / 100;
    if (chf <= 0)
        return null;
    // Rounded DOWN: never claim more than the arithmetic gives.
    const percent = Math.floor((chf / (monthlyChf * 12)) * 100);
    return { chf, percent };
}
export function formatChf(amount, locale = "en") {
    const whole = Number.isInteger(amount);
    return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "CHF",
        minimumFractionDigits: whole ? 0 : 2,
        maximumFractionDigits: 2,
    }).format(amount);
}
