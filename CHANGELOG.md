# Changelog

This retrospective record was added on 2026-10-27 from the immutable sources
linked below. Git commit dates are source dates, not inferred npm publication
dates. A GitHub release does not itself establish npm publication.
Application adoption and deployment evidence are tracked separately.

## 0.5.0

- `@bitbaum/paykit/plans/react`: `PlansScreen` (three cards max, yearly toggle on by default with an honest saving, one button per card, paid card first on a phone, a "Models" row, trust lines, `salesEnabled` off reads "Coming soon, get notified" and collects an email through `onNotify`), `CheckoutSheet` (Bitcoin, Card, TWINT in one tap) and `OwnKeySheet` (paste a key, only the last four shown back). All words are `labels`.
- `@bitbaum/paykit/plans`: `definePlans` (refuses "unlimited" and token counts), `yearlySaving`, `formatChf`, `startPlanCheckout` (Bitcoin through the OrangeCat provider priced in SAT from the app's rate, card and TWINT through Stripe), `availableMethods`.
- `@bitbaum/paykit/stripe`: `stripeTestOnlyProvider` — Stripe only when `STRIPE_TEST_ONLY=1`, and a live key is refused (`StripeLiveKeyRefusedError`).
- `react` is an optional peer dependency; the root, `/checkout`, `/orangecat`, `/stripe` and `/plans` entries stay React-free.

## 0.4.0

- `@bitbaum/paykit/stripe`: a second provider, cards, TWINT and wallets through a Stripe account. One-time hosted Checkout Sessions, the session read back for `status`, and the `Stripe-Signature` webhook check. Which methods are offered is the seller's Stripe Dashboard. No Stripe SDK and no new dependency.

## 0.3.0

- OrangeCat provider: with `apiKey` a payment is started and read through the keyed v1 API. A key owned by the payee is refused by OrangeCat; the provider then falls back to the account-less call so the customer still gets an invoice.

## 0.2.1

- `payee().payable` is `true` or `null`, never `false`: an entity with no address on its public record can still be paid through its owner's connected wallet.

## 0.2.0

- `@bitbaum/paykit/checkout`: a provider-neutral `PaymentProvider` (create a checkout for a plan, read its status, authenticate the provider's settlement call), time-boxed entitlement helpers and `applySettlement`, idempotent on the payment's id.
- `@bitbaum/paykit/orangecat`: the first provider, Bitcoin through an OrangeCat account, with its webhook signature check.

## 0.1.1

- [Tagged source `v0.1.1`](https://github.com/bitbaum/paykit/tree/d3038e303e6fe9e97a171131c7001637d104fd77)
- [Source commit](https://github.com/bitbaum/paykit/commit/d3038e303e6fe9e97a171131c7001637d104fd77), dated 2026-10-26.
- [GitHub release](https://github.com/bitbaum/paykit/releases/tag/v0.1.1), published 2026-10-26.

### Recorded release notes

#### What's Changed
* ci(publish): tag-driven npm Trusted Publishing by @catomean in https://github.com/bitbaum/paykit/pull/1
* Handle malformed payment URI escapes safely by @catomean in https://github.com/bitbaum/paykit/pull/3
* build: ship verified Git releases without install scripts by @catomean in https://github.com/bitbaum/paykit/pull/4

#### New Contributors
* @catomean made their first contribution in https://github.com/bitbaum/paykit/pull/1

**Full Changelog**: https://github.com/bitbaum/paykit/commits/v0.1.1
