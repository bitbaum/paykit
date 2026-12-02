"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from "react";
import { formatChf, yearlySaving } from "./config.js";
export const DEFAULT_PLANS_LABELS = {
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
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function PlansScreen(props) {
    const { config, onChoose, onNotify, onOpenOwnKey, currentPlan, locale = "en", } = props;
    const L = { ...DEFAULT_PLANS_LABELS, ...props.labels };
    const [period, setPeriod] = useState("year");
    const [notifying, setNotifying] = useState(false);
    const [email, setEmail] = useState("");
    const [notice, setNotice] = useState(null);
    const [done, setDone] = useState(false);
    const { paid } = config;
    const saving = yearlySaving(paid.monthlyChf, paid.yearlyChf);
    const yearly = period === "year";
    const price = yearly ? paid.yearlyChf / 12 : paid.monthlyChf;
    const priceNote = yearly
        ? L.perMonthBilledYearly(formatChf(paid.yearlyChf, locale))
        : L.perMonth;
    async function submitNotify(e) {
        e.preventDefault();
        if (!EMAIL.test(email.trim())) {
            setNotice(L.notifyInvalid);
            return;
        }
        try {
            await onNotify?.(email.trim());
            setDone(true);
            setNotice(null);
        }
        catch {
            setNotice(L.notifyInvalid);
        }
    }
    const showOwnKey = Boolean(onOpenOwnKey) && currentPlan !== "free";
    return (_jsxs("section", { "aria-label": "Plans", "data-plans-screen": true, children: [_jsx("style", { children: CSS }), _jsx("div", { style: {
                    display: "flex",
                    justifyContent: "center",
                    margin: "0 0 16px",
                }, children: _jsxs("div", { className: "pk-toggle", role: "group", "aria-label": "Billing period", children: [_jsx("button", { type: "button", "aria-pressed": !yearly, onClick: () => setPeriod("month"), children: L.monthly }), _jsxs("button", { type: "button", "aria-pressed": yearly, onClick: () => setPeriod("year"), children: [L.yearly, saving
                                    ? ` · ${L.save(saving.percent, formatChf(saving.chf, locale))}`
                                    : ""] })] }) }), _jsxs("ul", { className: "pk-plans", children: [_jsxs("li", { className: "pk-card pk-paid", "data-plan": "paid", children: [_jsx("h3", { style: { margin: 0 }, children: paid.name }), paid.tagline ? _jsx("p", { style: { margin: 0 }, children: paid.tagline }) : null, _jsxs("p", { style: { margin: 0 }, children: [_jsx("strong", { style: { fontSize: 28 }, children: formatChf(price, locale) }), " ", _jsx("span", { children: priceNote })] }), paid.allowance ? (_jsx("p", { style: { margin: 0 }, children: paid.allowance })) : null, _jsx(Features, { features: paid.features, models: paid.models, label: L.models }), !config.salesEnabled && notifying ? (done ? (_jsx("p", { role: "status", style: { margin: 0 }, children: L.notifyThanks })) : (_jsxs("form", { onSubmit: submitNotify, style: { display: "grid", gap: 8 }, children: [_jsx("input", { type: "email", required: true, autoComplete: "email", "aria-label": "Email", placeholder: L.notifyPlaceholder, value: email, onChange: (e) => setEmail(e.target.value), style: { minHeight: 44, padding: "0 12px", font: "inherit" } }), notice ? (_jsx("span", { role: "alert", style: { fontSize: 13 }, children: notice })) : null, _jsx("button", { type: "submit", className: "pk-cta", children: L.notifySubmit })] }))) : config.salesEnabled ? (_jsx("button", { type: "button", className: "pk-cta", onClick: () => onChoose({ plan: "paid", period }), children: L.getPlan(paid.name) })) : (_jsx("button", { type: "button", className: "pk-cta", onClick: () => setNotifying(true), children: L.comingSoon }))] }), _jsxs("li", { className: "pk-card pk-free", "data-plan": "free", children: [_jsx("h3", { style: { margin: 0 }, children: config.free.name }), config.free.tagline ? (_jsx("p", { style: { margin: 0 }, children: config.free.tagline })) : null, _jsx("p", { style: { margin: 0 }, children: _jsx("strong", { style: { fontSize: 28 }, children: formatChf(0, locale) }) }), config.free.allowance ? (_jsx("p", { style: { margin: 0 }, children: config.free.allowance })) : null, _jsx(Features, { features: config.free.features, models: config.free.models, label: L.models }), _jsx("button", { type: "button", className: "pk-cta", onClick: () => onChoose({ plan: "free", period }), children: L.startFree })] }), _jsxs("li", { className: "pk-card pk-org", "data-plan": "org", children: [_jsx("h3", { style: { margin: 0 }, children: config.org.name }), config.org.tagline ? (_jsx("p", { style: { margin: 0 }, children: config.org.tagline })) : null, _jsx("p", { style: { margin: 0 }, children: _jsx("strong", { style: { fontSize: 28 }, children: L.custom }) }), config.org.allowance ? (_jsx("p", { style: { margin: 0 }, children: config.org.allowance })) : null, _jsx(Features, { features: config.org.features, models: config.org.models, label: L.models }), _jsx("a", { className: "pk-cta", href: config.org.contactHref, children: L.contactUs })] })] }), showOwnKey ? (_jsx("p", { style: { margin: 0, textAlign: "center" }, children: _jsx("button", { type: "button", className: "pk-own", onClick: onOpenOwnKey, children: L.ownKeyLink }) })) : null, _jsxs("ul", { className: "pk-trust", "data-trust": true, children: [_jsx("li", { children: L.trustPrices }), _jsx("li", { children: L.trustHosting }), config.bitcoin === false ? null : _jsx("li", { children: L.trustNoRenew })] })] }));
}
function Features(props) {
    return (_jsxs(_Fragment, { children: [_jsx("ul", { className: "pk-feats", children: props.features.map((f) => (_jsx("li", { children: f }, f))) }), _jsxs("dl", { className: "pk-models", children: [_jsx("dt", { children: props.label }), _jsx("dd", { children: props.models })] })] }));
}
export const DEFAULT_CHECKOUT_LABELS = {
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
export function CheckoutSheet(props) {
    const L = { ...DEFAULT_CHECKOUT_LABELS, ...props.labels };
    const [busy, setBusy] = useState(null);
    const [failed, setFailed] = useState(false);
    const go = props.navigate ?? ((url) => window.location.assign(url));
    async function pay(method) {
        setBusy(method);
        setFailed(false);
        try {
            go(await props.onPay(method));
        }
        catch {
            setFailed(true);
            setBusy(null);
        }
    }
    return (_jsxs("div", { role: "dialog", "aria-modal": "true", "aria-label": L.title, "data-checkout-sheet": true, style: { display: "grid", gap: 12 }, children: [_jsx("style", { children: CSS }), _jsx("h3", { style: { margin: 0 }, children: L.title }), _jsx("p", { style: { margin: 0 }, children: props.summary }), props.methods.map((m) => (_jsxs("div", { children: [_jsx("button", { type: "button", className: "pk-cta", disabled: busy !== null, onClick: () => pay(m), children: busy === m ? L.working : L[m] }), m === "bitcoin" ? _jsx("small", { children: L.bitcoinNote }) : null] }, m))), props.testMode && props.methods.some((m) => m !== "bitcoin") ? (_jsx("small", { children: L.testMode })) : null, failed ? _jsx("span", { role: "alert", children: L.failed }) : null, props.onClose ? (_jsx("button", { type: "button", className: "pk-own", onClick: props.onClose, children: L.cancel })) : null] }));
}
export const DEFAULT_OWNKEY_LABELS = {
    title: "Use your own API key",
    provider: "Provider",
    keyField: "API key",
    save: "Save key",
    remove: "Remove key",
    close: "Close",
    saved: (l) => `Key saved, ending in ${l}.`,
    privacy: "Stored encrypted on our server. It is never shown again.",
    skipsAllowance: "Answers on your own key are billed by your provider and do not use your monthly allowance.",
    failed: "That key was not accepted.",
};
export function OwnKeySheet(props) {
    const L = { ...DEFAULT_OWNKEY_LABELS, ...props.labels };
    const [vendor, setVendor] = useState(props.vendors[0]?.id ?? "");
    const [key, setKey] = useState("");
    const [last4, setLast4] = useState(props.saved?.last4 ?? null);
    const [failed, setFailed] = useState(false);
    const link = props.vendors.find((v) => v.id === vendor)?.keyUrl;
    async function save(e) {
        e.preventDefault();
        setFailed(false);
        try {
            const out = await props.onSave({ vendor, key });
            setLast4(out.last4);
            setKey("");
        }
        catch {
            setFailed(true);
        }
    }
    return (_jsxs("div", { role: "dialog", "aria-modal": "true", "aria-label": L.title, "data-ownkey-sheet": true, style: { display: "grid", gap: 12 }, children: [_jsx("style", { children: CSS }), _jsx("h3", { style: { margin: 0 }, children: L.title }), _jsxs("form", { onSubmit: save, style: { display: "grid", gap: 8 }, children: [_jsxs("label", { style: { display: "grid", gap: 4 }, children: [L.provider, _jsx("select", { value: vendor, onChange: (e) => setVendor(e.target.value), style: { minHeight: 44, font: "inherit" }, children: props.vendors.map((v) => (_jsx("option", { value: v.id, children: v.label }, v.id))) })] }), _jsxs("label", { style: { display: "grid", gap: 4 }, children: [L.keyField, _jsx("input", { type: "password", autoComplete: "off", spellCheck: false, required: true, value: key, onChange: (e) => setKey(e.target.value), style: { minHeight: 44, padding: "0 12px", font: "inherit" } })] }), link ? (_jsx("a", { href: link, target: "_blank", rel: "noreferrer noopener", style: { fontSize: 13 }, children: props.vendors.find((v) => v.id === vendor)?.label })) : null, _jsx("button", { type: "submit", className: "pk-cta", children: L.save })] }), last4 ? (_jsx("p", { role: "status", style: { margin: 0 }, children: L.saved(last4) })) : null, failed ? (_jsx("p", { role: "alert", style: { margin: 0 }, children: L.failed })) : null, _jsx("small", { children: L.privacy }), _jsx("small", { children: L.skipsAllowance }), _jsxs("div", { style: { display: "flex", gap: 12 }, children: [last4 && props.onRemove ? (_jsx("button", { type: "button", className: "pk-own", onClick: async () => {
                            await props.onRemove?.();
                            setLast4(null);
                        }, children: L.remove })) : null, _jsx("button", { type: "button", className: "pk-own", onClick: props.onClose, children: L.close })] })] }));
}
