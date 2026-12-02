"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import type { PayMethod } from "./checkout.js";
import { formatChf, yearlySaving } from "./config.js";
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

export const DEFAULT_PLANS_LABELS: PlansLabels = {
  monthly: "Monthly",
  yearly: "Yearly",
  save: (p, chf) => `Save ${p}% (${chf} a year)`,
  perMonth: "/ month",
  perMonthBilledYearly: (y) => `/ month, billed ${y} a year`,
  free: "Free",
  custom: "Custom",
  models: "Models",
  startFree: "Start free",
  getPlan: (n) => `Get ${n}`,
  comingSoon: "Coming soon, get notified",
  contactUs: "Contact us",
  notifyPlaceholder: "you@example.com",
  notifySubmit: "Notify me",
  notifyThanks: "Thanks. We will write to you when it is on sale.",
  notifyInvalid: "That does not look like an email address.",
  recommended: "Recommended",
  currentPlan: "Your plan",
  ownKeyLink: "Use your own API key",
  trustPrices: "Prices in CHF.",
  trustHosting: "Hosted in the EU (Germany, Hetzner).",
  trustNoRenew: "Bitcoin passes do not renew automatically.",
};

const CSS = `
.pk-plans{display:grid;gap:16px;grid-template-columns:minmax(0,1fr);margin:0;padding:0;list-style:none}
.pk-plans .pk-paid{order:-1}
@media (min-width:768px){.pk-plans{grid-template-columns:repeat(3,minmax(0,1fr))}.pk-plans .pk-paid{order:0}}
.pk-card{display:flex;flex-direction:column;gap:12px;padding:20px;border:1px solid var(--pk-border,#d0d5dd);border-radius:12px;background:var(--pk-card,#fff);color:var(--pk-text,#101828)}
.pk-card.pk-paid{border-color:var(--pk-accent,#101828);border-width:2px}
.pk-cta{display:block;box-sizing:border-box;width:100%;min-height:44px;padding:10px 16px;border-radius:8px;border:1px solid var(--pk-accent,#101828);background:var(--pk-accent,#101828);color:var(--pk-on-accent,#fff);font:inherit;font-weight:600;text-align:center;text-decoration:none;cursor:pointer}
.pk-card:not(.pk-paid) .pk-cta{background:transparent;color:var(--pk-accent,#101828)}
.pk-feats{margin:0;padding-left:18px;display:grid;gap:4px;font-size:14px}
.pk-models{margin:0;font-size:14px;display:flex;gap:6px}
.pk-models dt{font-weight:600}.pk-models dd{margin:0}
.pk-toggle{display:inline-flex;gap:4px;padding:4px;border:1px solid var(--pk-border,#d0d5dd);border-radius:999px}
.pk-toggle button{min-height:36px;padding:4px 14px;border:0;border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.pk-toggle button[aria-pressed=true]{background:var(--pk-accent,#101828);color:var(--pk-on-accent,#fff)}
.pk-trust{margin:16px 0 0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--pk-muted,#475467)}
.pk-own{display:inline-block;margin-top:12px;padding:0;border:0;background:none;color:var(--pk-muted,#475467);font:inherit;font-size:13px;text-decoration:underline;cursor:pointer}
`;

export type PlansScreenProps = {
  config: PlansConfig;
  /** The person picked a card's button. Not called for "Coming soon" or "Contact us". */
  onChoose: (choice: { plan: "free" | "paid"; period: BillingPeriod }) => void;
  /** Collect an email while `salesEnabled` is false. Throw to show the error state. */
  onNotify?: (email: string) => Promise<void>;
  /** Show "Use your own API key" under the cards; called when it is tapped. */
  onOpenOwnKey?: () => void;
  /** The person's current plan. A free plan hides the own-key link: own keys are for paid plans. */
  currentPlan?: PlanId;
  locale?: string;
  labels?: Partial<PlansLabels>;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PlansScreen(props: PlansScreenProps) {
  const {
    config,
    onChoose,
    onNotify,
    onOpenOwnKey,
    currentPlan,
    locale = "en",
  } = props;
  const L: PlansLabels = { ...DEFAULT_PLANS_LABELS, ...props.labels };
  const [period, setPeriod] = useState<BillingPeriod>("year");
  const [notifying, setNotifying] = useState(false);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const { paid } = config;
  const saving = yearlySaving(paid.monthlyChf, paid.yearlyChf);
  const yearly = period === "year";
  const price = yearly ? paid.yearlyChf / 12 : paid.monthlyChf;
  const priceNote = yearly
    ? L.perMonthBilledYearly(formatChf(paid.yearlyChf, locale))
    : L.perMonth;

  async function submitNotify(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setNotice(L.notifyInvalid);
      return;
    }
    try {
      await onNotify?.(email.trim());
      setDone(true);
      setNotice(null);
    } catch {
      setNotice(L.notifyInvalid);
    }
  }

  const showOwnKey = Boolean(onOpenOwnKey) && currentPlan !== "free";

  return (
    <section aria-label="Plans" data-plans-screen>
      <style>{CSS}</style>
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          margin: "0 0 16px",
        }}
      >
        <div className="pk-toggle" role="group" aria-label="Billing period">
          <button
            type="button"
            aria-pressed={!yearly}
            onClick={() => setPeriod("month")}
          >
            {L.monthly}
          </button>
          <button
            type="button"
            aria-pressed={yearly}
            onClick={() => setPeriod("year")}
          >
            {L.yearly}
            {saving
              ? ` · ${L.save(saving.percent, formatChf(saving.chf, locale))}`
              : ""}
          </button>
        </div>
      </div>

      <ul className="pk-plans">
        <li className="pk-card pk-paid" data-plan="paid">
          <h3 style={{ margin: 0 }}>{paid.name}</h3>
          {paid.tagline ? <p style={{ margin: 0 }}>{paid.tagline}</p> : null}
          <p style={{ margin: 0 }}>
            <strong style={{ fontSize: 28 }}>{formatChf(price, locale)}</strong>{" "}
            <span>{priceNote}</span>
          </p>
          {paid.allowance ? (
            <p style={{ margin: 0 }}>{paid.allowance}</p>
          ) : null}
          <Features
            features={paid.features}
            models={paid.models}
            label={L.models}
          />
          {!config.salesEnabled && notifying ? (
            done ? (
              <p role="status" style={{ margin: 0 }}>
                {L.notifyThanks}
              </p>
            ) : (
              <form onSubmit={submitNotify} style={{ display: "grid", gap: 8 }}>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  aria-label="Email"
                  placeholder={L.notifyPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ minHeight: 44, padding: "0 12px", font: "inherit" }}
                />
                {notice ? (
                  <span role="alert" style={{ fontSize: 13 }}>
                    {notice}
                  </span>
                ) : null}
                <button type="submit" className="pk-cta">
                  {L.notifySubmit}
                </button>
              </form>
            )
          ) : config.salesEnabled ? (
            <button
              type="button"
              className="pk-cta"
              onClick={() => onChoose({ plan: "paid", period })}
            >
              {L.getPlan(paid.name)}
            </button>
          ) : (
            <button
              type="button"
              className="pk-cta"
              onClick={() => setNotifying(true)}
            >
              {L.comingSoon}
            </button>
          )}
        </li>

        <li className="pk-card pk-free" data-plan="free">
          <h3 style={{ margin: 0 }}>{config.free.name}</h3>
          {config.free.tagline ? (
            <p style={{ margin: 0 }}>{config.free.tagline}</p>
          ) : null}
          <p style={{ margin: 0 }}>
            <strong style={{ fontSize: 28 }}>{formatChf(0, locale)}</strong>
          </p>
          {config.free.allowance ? (
            <p style={{ margin: 0 }}>{config.free.allowance}</p>
          ) : null}
          <Features
            features={config.free.features}
            models={config.free.models}
            label={L.models}
          />
          <button
            type="button"
            className="pk-cta"
            onClick={() => onChoose({ plan: "free", period })}
          >
            {L.startFree}
          </button>
        </li>

        <li className="pk-card pk-org" data-plan="org">
          <h3 style={{ margin: 0 }}>{config.org.name}</h3>
          {config.org.tagline ? (
            <p style={{ margin: 0 }}>{config.org.tagline}</p>
          ) : null}
          <p style={{ margin: 0 }}>
            <strong style={{ fontSize: 28 }}>{L.custom}</strong>
          </p>
          {config.org.allowance ? (
            <p style={{ margin: 0 }}>{config.org.allowance}</p>
          ) : null}
          <Features
            features={config.org.features}
            models={config.org.models}
            label={L.models}
          />
          <a className="pk-cta" href={config.org.contactHref}>
            {L.contactUs}
          </a>
        </li>
      </ul>

      {showOwnKey ? (
        <p style={{ margin: 0, textAlign: "center" }}>
          <button type="button" className="pk-own" onClick={onOpenOwnKey}>
            {L.ownKeyLink}
          </button>
        </p>
      ) : null}

      <ul className="pk-trust" data-trust>
        <li>{L.trustPrices}</li>
        <li>{L.trustHosting}</li>
        {config.bitcoin === false ? null : <li>{L.trustNoRenew}</li>}
      </ul>
    </section>
  );
}

function Features(props: {
  features: string[];
  models: string;
  label: string;
}) {
  return (
    <>
      <ul className="pk-feats">
        {props.features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <dl className="pk-models">
        <dt>{props.label}</dt>
        <dd>{props.models}</dd>
      </dl>
    </>
  );
}

/* ───────────── Screen 2: how to pay ───────────── */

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

export const DEFAULT_CHECKOUT_LABELS: CheckoutLabels = {
  title: "How would you like to pay?",
  bitcoin: "Bitcoin",
  card: "Card",
  twint: "TWINT",
  bitcoinNote: "One payment. It does not renew by itself.",
  testMode: "Test mode: no real payment is taken.",
  working: "One moment…",
  failed: "That did not work. Please try again.",
  cancel: "Back",
};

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

export function CheckoutSheet(props: CheckoutSheetProps) {
  const L: CheckoutLabels = { ...DEFAULT_CHECKOUT_LABELS, ...props.labels };
  const [busy, setBusy] = useState<PayMethod | null>(null);
  const [failed, setFailed] = useState(false);
  const go = props.navigate ?? ((url: string) => window.location.assign(url));

  async function pay(method: PayMethod) {
    setBusy(method);
    setFailed(false);
    try {
      go(await props.onPay(method));
    } catch {
      setFailed(true);
      setBusy(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={L.title}
      data-checkout-sheet
      style={{ display: "grid", gap: 12 }}
    >
      <style>{CSS}</style>
      <h3 style={{ margin: 0 }}>{L.title}</h3>
      <p style={{ margin: 0 }}>{props.summary}</p>
      {props.methods.map((m) => (
        <div key={m}>
          <button
            type="button"
            className="pk-cta"
            disabled={busy !== null}
            onClick={() => pay(m)}
          >
            {busy === m ? L.working : L[m]}
          </button>
          {m === "bitcoin" ? <small>{L.bitcoinNote}</small> : null}
        </div>
      ))}
      {props.testMode && props.methods.some((m) => m !== "bitcoin") ? (
        <small>{L.testMode}</small>
      ) : null}
      {failed ? <span role="alert">{L.failed}</span> : null}
      {props.onClose ? (
        <button type="button" className="pk-own" onClick={props.onClose}>
          {L.cancel}
        </button>
      ) : null}
    </div>
  );
}

/* ───────────── The own-key sheet ───────────── */

export type OwnKeyVendor = { id: string; label: string; keyUrl?: string };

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

export const DEFAULT_OWNKEY_LABELS: OwnKeyLabels = {
  title: "Use your own API key",
  provider: "Provider",
  keyField: "API key",
  save: "Save key",
  remove: "Remove key",
  close: "Close",
  saved: (l) => `Key saved, ending in ${l}.`,
  privacy: "Stored encrypted on our server. It is never shown again.",
  skipsAllowance:
    "Answers on your own key are billed by your provider and do not use your monthly allowance.",
  failed: "That key was not accepted.",
};

export type OwnKeySheetProps = {
  vendors: OwnKeyVendor[];
  /** What is already saved: only the last four characters ever come back. */
  saved?: { vendor: string; last4: string } | null;
  /** Server call: seal and store. Answer `{ last4 }`, or throw. The key is not kept here afterwards. */
  onSave: (input: {
    vendor: string;
    key: string;
  }) => Promise<{ last4: string }>;
  onRemove?: () => Promise<void>;
  onClose: () => void;
  labels?: Partial<OwnKeyLabels>;
};

export function OwnKeySheet(props: OwnKeySheetProps) {
  const L: OwnKeyLabels = { ...DEFAULT_OWNKEY_LABELS, ...props.labels };
  const [vendor, setVendor] = useState(props.vendors[0]?.id ?? "");
  const [key, setKey] = useState("");
  const [last4, setLast4] = useState<string | null>(props.saved?.last4 ?? null);
  const [failed, setFailed] = useState(false);
  const link = props.vendors.find((v) => v.id === vendor)?.keyUrl;

  async function save(e: FormEvent) {
    e.preventDefault();
    setFailed(false);
    try {
      const out = await props.onSave({ vendor, key });
      setLast4(out.last4);
      setKey("");
    } catch {
      setFailed(true);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={L.title}
      data-ownkey-sheet
      style={{ display: "grid", gap: 12 }}
    >
      <style>{CSS}</style>
      <h3 style={{ margin: 0 }}>{L.title}</h3>
      <form onSubmit={save} style={{ display: "grid", gap: 8 }}>
        <label style={{ display: "grid", gap: 4 }}>
          {L.provider}
          <select
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            style={{ minHeight: 44, font: "inherit" }}
          >
            {props.vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          {L.keyField}
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
            value={key}
            onChange={(e) => setKey(e.target.value)}
            style={{ minHeight: 44, padding: "0 12px", font: "inherit" }}
          />
        </label>
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noreferrer noopener"
            style={{ fontSize: 13 }}
          >
            {props.vendors.find((v) => v.id === vendor)?.label}
          </a>
        ) : null}
        <button type="submit" className="pk-cta">
          {L.save}
        </button>
      </form>
      {last4 ? (
        <p role="status" style={{ margin: 0 }}>
          {L.saved(last4)}
        </p>
      ) : null}
      {failed ? (
        <p role="alert" style={{ margin: 0 }}>
          {L.failed}
        </p>
      ) : null}
      <small>{L.privacy}</small>
      <small>{L.skipsAllowance}</small>
      <div style={{ display: "flex", gap: 12 }}>
        {last4 && props.onRemove ? (
          <button
            type="button"
            className="pk-own"
            onClick={async () => {
              await props.onRemove?.();
              setLast4(null);
            }}
          >
            {L.remove}
          </button>
        ) : null}
        <button type="button" className="pk-own" onClick={props.onClose}>
          {L.close}
        </button>
      </div>
    </div>
  );
}
