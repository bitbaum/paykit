const DAYS = { month: 30, year: 365 };
/** Which methods this server can start, for the screen that asks. */
export function availableMethods(providers) {
    return providers.card ? ["bitcoin", "card", "twint"] : ["bitcoin"];
}
/**
 * Screen 3's thing to pay: a checkout at the right provider.
 * `chfToSats` is the app's own rate source; Bitcoin is priced in whole SAT, cards in rappen.
 */
export async function startPlanCheckout(input) {
    const { config, providers, method, period, reference } = input;
    if (!config.salesEnabled)
        throw new Error("Sales are not enabled.");
    const chf = period === "year" ? config.paid.yearlyChf : config.paid.monthlyChf;
    const refs = config.paid.providerRefs ?? {};
    if (method === "bitcoin") {
        const sats = Math.round(await input.chfToSats(chf));
        if (!Number.isInteger(sats) || sats <= 0)
            throw new Error("No Bitcoin price for that amount.");
        const plan = {
            id: `paid-${period}`,
            days: DAYS[period],
            price: { amount: sats, currency: "SAT" },
            providerRef: refs.bitcoin ?? "",
        };
        return providers.bitcoin.createCheckout({ plan, reference });
    }
    if (!providers.card)
        throw new Error("Card and TWINT are not switched on.");
    const plan = {
        id: `paid-${period}`,
        days: DAYS[period],
        price: { amount: Math.round(chf * 100), currency: "CHF" },
        providerRef: refs.card ?? `paid-${period}`,
    };
    return providers.card.createCheckout({ plan, reference });
}
