"use client";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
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
.pk-sheet{display:grid;gap:14px;box-sizing:border-box;max-width:420px;width:100%;margin:0 auto;padding:20px;color:var(--pk-text,#101828)}
.pk-methods{display:grid;gap:8px;margin:0;padding:0;border:0;min-width:0}
.pk-opt{position:relative;display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 14px;border:1px solid var(--pk-border,#d0d5dd);border-radius:10px;background:var(--pk-card,#fff);cursor:pointer}
.pk-opt input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
.pk-opt::before{content:"";flex:none;width:18px;height:18px;border:2px solid var(--pk-muted,#475467);border-radius:50%;box-sizing:border-box}
.pk-opt:has(input:checked){border-color:var(--pk-accent,#101828);box-shadow:0 0 0 1px var(--pk-accent,#101828)}
.pk-opt:has(input:checked)::before{border-color:var(--pk-accent,#101828);background:radial-gradient(var(--pk-accent,#101828) 45%,transparent 50%)}
.pk-opt:has(input:focus-visible){outline:3px solid var(--pk-focus,#2563eb);outline-offset:2px}
.pk-opt-body{display:grid;gap:2px}.pk-opt-body small{color:var(--pk-muted,#475467);font-size:13px}
.pk-sats,.pk-hint{margin:0;font-size:14px;color:var(--pk-muted,#475467)}
.pk-qr{display:flex;justify-content:center;padding:12px;border:1px solid var(--pk-border,#d0d5dd);border-radius:12px;background:#fff}
.pk-qr svg,.pk-qr img,.pk-qr canvas{max-width:100%;height:auto}
.pk-code{display:block;max-height:4.5em;overflow:auto;overflow-wrap:anywhere;padding:8px 10px;border-radius:8px;background:var(--pk-code-bg,#f2f4f7);font-size:12px}
.pk-link{min-height:44px;padding:0 8px;border:0;background:none;color:var(--pk-text,#101828);font:inherit;font-size:14px;text-decoration:underline;cursor:pointer}
.pk-cta:disabled{opacity:.6;cursor:default}
.pk-cta:focus-visible,.pk-link:focus-visible,.pk-own:focus-visible,.pk-toggle button:focus-visible{outline:3px solid var(--pk-focus,#2563eb);outline-offset:2px}
.pk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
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

/* ───────────── Screen 2: pay (and, for Bitcoin, scan) ───────────── */

export type CheckoutLabels = {
  /** Heading: "Pay CHF 90 to Heidi". */
  title: (amount: string, recipient: string) => string;
  chooseMethod: string;
  bitcoin: string;
  card: string;
  twint: string;
  bitcoinNote: string;
  cardNote: string;
  twintNote: string;
  /** The primary button on the picker screen: "Pay CHF 90". */
  pay: (amount: string) => string;
  /** "About 123,456 sats". */
  sats: (formatted: string) => string;
  scanQr: string;
  scanTitle: string;
  scanHint: string;
  copy: string;
  copied: string;
  back: string;
  testMode: string;
  working: string;
  failed: string;
};

export const DEFAULT_CHECKOUT_LABELS: CheckoutLabels = {
  title: (amount, recipient) => `Pay ${amount} to ${recipient}`,
  chooseMethod: "Pay with",
  bitcoin: "Bitcoin via OrangeCat",
  card: "Card",
  twint: "TWINT",
  bitcoinNote: "One payment. It does not renew by itself.",
  cardNote: "Visa, Mastercard and wallets",
  twintNote: "Pay with the TWINT app",
  pay: (amount) => `Pay ${amount}`,
  sats: (n) => `About ${n} sats`,
  scanQr: "Scan QR code",
  scanTitle: "Scan with your Bitcoin wallet",
  scanHint: "Open your wallet, scan the code, confirm. This page updates when the payment arrives.",
  copy: "Copy payment code",
  copied: "Copied",
  back: "Back",
  testMode: "Test mode: no real payment is taken.",
  working: "One moment…",
  failed: "That did not work. Please try again.",
};

/** An extra way to pay, switched on by the app's own config. */
export type ExtraMethod = { id: string; label: string; note?: string };

export type CheckoutSheetProps = {
  /** Who is paid: the app or recipient name, shown in the heading. */
  recipient: string;
  /** What is charged, in CHF. */
  amountChf: number;
  /** The same price in sats, shown while Bitcoin is picked. The app's own rate. */
  sats?: number;
  /** Optional line under the heading, e.g. "Plus, yearly". */
  summary?: string;
  methods: PayMethod[];
  /** More methods, by config. They go through `onPay` with their own id. */
  extraMethods?: ExtraMethod[];
  /** Start the checkout on the server; answer with the page to pay on. */
  onPay: (method: string) => Promise<string>;
  /**
   * Turns on "Scan QR code" for Bitcoin: start the Bitcoin checkout and
   * answer with what the QR encodes (`checkout.invoice`).
   */
  onShowQr?: () => Promise<string>;
  /**
   * Draws the QR for a string. Paykit ships no QR library: pass your own, e.g.
   * `(v) => <QRCodeSVG value={v} size={216} marginSize={4} />` (qrcode.react).
   * Without it the scan screen still shows the code to copy.
   */
  renderQr?: (value: string) => ReactNode;
  /** Go to the pay page. Default: `window.location.assign`. */
  navigate?: (url: string) => void;
  onClose?: () => void;
  /** Card and TWINT run on Stripe test keys: say so. */
  testMode?: boolean;
  locale?: string;
  labels?: Partial<CheckoutLabels>;
};

type Option = { id: string; label: string; note?: string };

export function CheckoutSheet(props: CheckoutSheetProps) {
  const L: CheckoutLabels = { ...DEFAULT_CHECKOUT_LABELS, ...props.labels };
  const locale = props.locale ?? "en";
  const options: Option[] = [
    ...props.methods.map((m) => ({
      id: m,
      label: L[m],
      note:
        m === "bitcoin" ? L.bitcoinNote : m === "card" ? L.cardNote : L.twintNote,
    })),
    ...(props.extraMethods ?? []),
  ];
  const [picked, setPicked] = useState(options[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const go = props.navigate ?? ((url: string) => window.location.assign(url));
  const amount = formatChf(props.amountChf, locale);
  const title = L.title(amount, props.recipient);
  const bitcoinPicked = picked === "bitcoin";
  const showSats = bitcoinPicked && props.sats !== undefined && props.sats > 0;

  async function pay() {
    setBusy(true);
    setFailed(false);
    try {
      go(await props.onPay(picked));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  async function scan() {
    if (!props.onShowQr) return;
    setBusy(true);
    setFailed(false);
    try {
      setCode(await props.onShowQr());
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  async function copy() {
    if (code === null) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const head = (
    <header style={{ display: "grid", gap: 4 }}>
      <h3 id="pk-co-title" style={{ margin: 0, fontSize: 20, lineHeight: 1.3 }}>
        {title}
      </h3>
      {props.summary ? (
        <p style={{ margin: 0, color: "var(--pk-muted,#475467)", fontSize: 14 }}>
          {props.summary}
        </p>
      ) : null}
    </header>
  );

  if (code !== null) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pk-co-title"
        data-checkout-sheet
        data-screen="scan"
        className="pk-sheet"
      >
        <style>{CSS}</style>
        {head}
        <p style={{ margin: 0, fontWeight: 600 }}>{L.scanTitle}</p>
        {props.renderQr ? (
          <div className="pk-qr" data-qr>
            {props.renderQr(code)}
          </div>
        ) : null}
        {showSats ? (
          <p className="pk-sats">{L.sats(props.sats!.toLocaleString(locale))}</p>
        ) : null}
        <p className="pk-hint">{L.scanHint}</p>
        <code className="pk-code" data-code>
          {code}
        </code>
        <button type="button" className="pk-cta" onClick={copy}>
          {copied ? L.copied : L.copy}
        </button>
        <span role="status" className="pk-sr">
          {copied ? L.copied : ""}
        </span>
        <button
          type="button"
          className="pk-link"
          onClick={() => {
            setCode(null);
            setCopied(false);
          }}
        >
          {L.back}
        </button>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pk-co-title"
      data-checkout-sheet
      data-screen="pay"
      className="pk-sheet"
    >
      <style>{CSS}</style>
      {head}
      <fieldset className="pk-methods" disabled={busy}>
        <legend className="pk-sr">{L.chooseMethod}</legend>
        {options.map((o) => (
          <label key={o.id} className="pk-opt" data-method={o.id}>
            <input
              type="radio"
              name="pk-method"
              value={o.id}
              checked={picked === o.id}
              onChange={() => setPicked(o.id)}
            />
            <span className="pk-opt-body">
              <strong>{o.label}</strong>
              {o.note ? <small>{o.note}</small> : null}
            </span>
          </label>
        ))}
      </fieldset>
      {showSats ? (
        <p className="pk-sats" data-sats>
          {L.sats(props.sats!.toLocaleString(locale))}
        </p>
      ) : null}
      {props.testMode && picked !== "bitcoin" ? (
        <small className="pk-hint">{L.testMode}</small>
      ) : null}
      {failed ? <span role="alert">{L.failed}</span> : null}
      <button
        type="button"
        className="pk-cta"
        disabled={busy || !picked}
        onClick={pay}
      >
        {busy ? L.working : L.pay(amount)}
      </button>
      {bitcoinPicked && props.onShowQr ? (
        <button type="button" className="pk-link" disabled={busy} onClick={scan}>
          {L.scanQr}
        </button>
      ) : null}
      {props.onClose ? (
        <button type="button" className="pk-link" onClick={props.onClose}>
          {L.back}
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
