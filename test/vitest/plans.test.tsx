import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  definePlans,
  formatChf,
  yearlySaving,
} from "../../src/plans/config.js";
import type { PlansConfig } from "../../src/plans/config.js";
import {
  availableMethods,
  startPlanCheckout,
} from "../../src/plans/checkout.js";
import {
  CheckoutSheet,
  OwnKeySheet,
  PlansScreen,
} from "../../src/plans/react.js";
import {
  StripeLiveKeyRefusedError,
  isStripeTestKey,
  stripeTestOnlyProvider,
} from "../../src/stripe/index.js";
import type { Checkout, PaymentProvider } from "../../src/checkout/types.js";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const config: PlansConfig = {
  salesEnabled: true,
  free: {
    name: "Free",
    allowance: "A small daily amount",
    features: ["Core lessons"],
    models: "Free model",
  },
  paid: {
    name: "Plus",
    monthlyChf: 9,
    yearlyChf: 90,
    allowance: "CHF 4 of AI use every month",
    features: ["Spoken answers"],
    models: "Standard model",
    providerRefs: { bitcoin: "prod-1" },
  },
  org: {
    name: "Organisations",
    features: ["Seats"],
    models: "Standard model",
    contactHref: "mailto:hi@example.org",
  },
};

// Intl puts a no-break space between "CHF" and the amount, so a price never wraps.
const nb = (s: string | null) => (s ?? "").replace(/\u00a0/g, " ");
const html = (c: PlansConfig, extra = {}) =>
  nb(
    renderToStaticMarkup(
      <PlansScreen config={c} onChoose={() => {}} {...extra} />,
    ),
  );

describe("definePlans", () => {
  it("accepts an honest config", () => {
    expect(definePlans(config)).toBe(config);
  });
  it.each([
    ["unlimited", "Unlimited questions"],
    ["token count", "2 million tokens a month"],
    ["unbegrenzt", "Unbegrenzt fragen"],
  ])("refuses %s", (_n, text) => {
    expect(() =>
      definePlans({ ...config, free: { ...config.free, features: [text] } }),
    ).toThrow();
  });
  it("refuses a yearly price above twelve months and a missing Models row", () => {
    expect(() =>
      definePlans({ ...config, paid: { ...config.paid, yearlyChf: 120 } }),
    ).toThrow();
    expect(() =>
      definePlans({ ...config, org: { ...config.org, models: " " } }),
    ).toThrow();
  });
});

describe("saving", () => {
  it("is computed, rounded down, and absent when there is none", () => {
    expect(yearlySaving(9, 90)).toEqual({ chf: 18, percent: 16 });
    expect(yearlySaving(9, 108)).toBeNull();
    expect(nb(formatChf(4))).toBe("CHF 4");
    expect(nb(formatChf(7.5))).toBe("CHF 7.50");
  });
});

describe("PlansScreen markup", () => {
  it("has three cards, one action each, the paid card first, and Models rows", () => {
    const out = html(config);
    expect(out.match(/data-plan="/g)).toHaveLength(3);
    expect(out.indexOf('data-plan="paid"')).toBeLessThan(
      out.indexOf('data-plan="free"'),
    );
    expect(out.match(/class="pk-cta"/g)).toHaveLength(3);
    expect(out.match(/<dt>Models<\/dt>/g)).toHaveLength(3);
    expect(out).toContain("order:-1"); // paid first at phone width
  });
  it("starts on yearly with an honest saving", () => {
    const out = html(config);
    expect(out).toContain('aria-pressed="true">Yearly');
    expect(out).toContain("Save 16% (CHF 18 a year)");
    expect(out).toContain("CHF 7.50");
    expect(out).toContain("billed CHF 90 a year");
  });
  it("shows no saving when yearly is not cheaper", () => {
    expect(
      html({ ...config, paid: { ...config.paid, yearlyChf: 108 } }),
    ).not.toContain("Save ");
  });
  it("shows the three trust lines, and drops the renew line without Bitcoin", () => {
    const out = html(config);
    expect(out).toContain("Prices in CHF.");
    expect(out).toContain("Hosted in the EU (Germany, Hetzner).");
    expect(out).toContain("Bitcoin passes do not renew automatically.");
    expect(html({ ...config, bitcoin: false })).not.toContain("renew");
  });
  it("never says unlimited or tokens", () => {
    expect(html(config).toLowerCase()).not.toMatch(/unlimited|token/);
  });
  it("reads 'Coming soon, get notified' on the paid card when sales are off", () => {
    const out = html({ ...config, salesEnabled: false });
    expect(out).toContain("Coming soon, get notified");
    expect(out).not.toContain("Get Plus");
  });
  it("the Organisations button is Contact us, a link", () => {
    expect(html(config)).toContain(
      '<a class="pk-cta" href="mailto:hi@example.org">Contact us</a>',
    );
  });
  it("the own-key link shows under the cards unless the person is on Free", () => {
    const open = () => {};
    expect(html(config, { onOpenOwnKey: open })).toContain(
      "Use your own API key",
    );
    expect(html(config, { onOpenOwnKey: open, currentPlan: "paid" })).toContain(
      "Use your own API key",
    );
    expect(
      html(config, { onOpenOwnKey: open, currentPlan: "free" }),
    ).not.toContain("Use your own API key");
    expect(html(config)).not.toContain("Use your own API key");
  });
});

describe("PlansScreen behaviour", () => {
  async function mount(node: React.ReactElement) {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(node));
    return el;
  }
  const click = (el: Element) =>
    act(async () => {
      (el as HTMLElement).click();
    });

  it("toggling to monthly shows the monthly price, and choosing reports the period", async () => {
    const onChoose = vi.fn();
    const el = await mount(<PlansScreen config={config} onChoose={onChoose} />);
    const buttons = [...el.querySelectorAll(".pk-toggle button")];
    await click(buttons[0]!);
    expect(nb(el.textContent)).toContain("CHF 9 / month");
    await click(el.querySelector(".pk-paid .pk-cta")!);
    expect(onChoose).toHaveBeenCalledWith({ plan: "paid", period: "month" });
  });

  it("coming soon collects an email through the callback, still one button on the card", async () => {
    const onNotify = vi.fn().mockResolvedValue(undefined);
    const el = await mount(
      <PlansScreen
        config={{ ...config, salesEnabled: false }}
        onChoose={() => {}}
        onNotify={onNotify}
      />,
    );
    await click(el.querySelector(".pk-paid .pk-cta")!);
    expect(el.querySelectorAll(".pk-paid button")).toHaveLength(1);
    const input = el.querySelector(".pk-paid input") as HTMLInputElement;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!;
      set.call(input, "a@b.ch");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      el.querySelector(".pk-paid form")!.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    expect(onNotify).toHaveBeenCalledWith("a@b.ch");
    expect(el.textContent).toContain("We will write to you");
  });
});

describe("checkout", () => {
  const fake = (id: string): PaymentProvider & { last?: unknown } => {
    const p: PaymentProvider & { last?: unknown } = {
      id,
      async createCheckout(input) {
        p.last = input;
        return {
          provider: id,
          id: "c1",
          reference: input.reference,
          planId: input.plan.id,
          amount: input.plan.price,
          payUrl: `https://pay/${id}`,
          expiresAt: null,
        } satisfies Checkout;
      },
      async status() {
        return { state: "pending", paidAt: null };
      },
      verifyWebhook() {
        return { ok: false, reason: "n/a" };
      },
    };
    return p;
  };

  it("Bitcoin is priced in whole SAT from the app's rate, the year is 365 days", async () => {
    const bitcoin = fake("orangecat");
    const out = await startPlanCheckout({
      config,
      providers: { bitcoin },
      method: "bitcoin",
      period: "year",
      reference: "u",
      chfToSats: async (chf) => chf * 1000.4,
    });
    expect(out.payUrl).toBe("https://pay/orangecat");
    expect(bitcoin.last).toMatchObject({
      plan: {
        days: 365,
        price: { amount: 90036, currency: "SAT" },
        providerRef: "prod-1",
      },
    });
  });
  it("card and TWINT go to the card provider in rappen", async () => {
    const card = fake("stripe");
    for (const method of ["card", "twint"] as const) {
      await startPlanCheckout({
        config,
        providers: { bitcoin: fake("orangecat"), card },
        method,
        period: "month",
        reference: "u",
        chfToSats: async () => 1,
      });
      expect(card.last).toMatchObject({
        plan: { days: 30, price: { amount: 900, currency: "CHF" } },
      });
    }
  });
  it("refuses card without a card provider, and everything while sales are off", async () => {
    const base = {
      providers: { bitcoin: fake("orangecat") },
      period: "month" as const,
      reference: "u",
      chfToSats: async () => 1,
    };
    await expect(
      startPlanCheckout({ ...base, config, method: "card" }),
    ).rejects.toThrow();
    await expect(
      startPlanCheckout({
        ...base,
        config: { ...config, salesEnabled: false },
        method: "bitcoin",
      }),
    ).rejects.toThrow();
  });
  it("lists the methods the server can start", () => {
    expect(availableMethods({ bitcoin: fake("a") })).toEqual(["bitcoin"]);
    expect(availableMethods({ bitcoin: fake("a"), card: fake("b") })).toEqual([
      "bitcoin",
      "card",
      "twint",
    ]);
  });

  it("the sheet asks once and navigates to the pay page", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const navigate = vi.fn();
    const onPay = vi.fn().mockResolvedValue("https://pay/x");
    await act(async () =>
      createRoot(el).render(
        <CheckoutSheet
          summary="Plus, yearly"
          methods={["bitcoin", "card", "twint"]}
          onPay={onPay}
          navigate={navigate}
          testMode
        />,
      ),
    );
    expect(el.textContent).toContain("Test mode: no real payment is taken.");
    expect(el.textContent).toContain("does not renew by itself");
    await act(async () => {
      (el.querySelectorAll(".pk-cta")[2] as HTMLElement).click();
    });
    expect(onPay).toHaveBeenCalledWith("twint");
    expect(navigate).toHaveBeenCalledWith("https://pay/x");
  });
});

describe("Stripe is test-only and flagged", () => {
  const cfg = { successUrl: "https://a/ok", cancelUrl: "https://a/no" };
  it("is off unless STRIPE_TEST_ONLY=1", () => {
    expect(
      stripeTestOnlyProvider({ ...cfg, secretKey: "sk_test_abc123" }, {}),
    ).toBeNull();
    expect(
      stripeTestOnlyProvider(
        { ...cfg, secretKey: "sk_test_abc123" },
        { STRIPE_TEST_ONLY: "true" },
      ),
    ).toBeNull();
    expect(
      stripeTestOnlyProvider({ ...cfg }, { STRIPE_TEST_ONLY: "1" }),
    ).toBeNull();
  });
  it("builds a provider for a test key", () => {
    expect(
      stripeTestOnlyProvider(
        { ...cfg, secretKey: "sk_test_abc123" },
        { STRIPE_TEST_ONLY: "1" },
      )?.id,
    ).toBe("stripe");
    expect(
      stripeTestOnlyProvider(
        { ...cfg, secretKey: "rk_test_abc123" },
        { STRIPE_TEST_ONLY: "1" },
      )?.id,
    ).toBe("stripe");
  });
  it("refuses a live key with the flag on, and never builds with the flag off", () => {
    for (const key of ["sk_live_abc123", "rk_live_abc123", "whatever"]) {
      expect(() =>
        stripeTestOnlyProvider(
          { ...cfg, secretKey: key },
          { STRIPE_TEST_ONLY: "1" },
        ),
      ).toThrow(StripeLiveKeyRefusedError);
      expect(stripeTestOnlyProvider({ ...cfg, secretKey: key }, {})).toBeNull();
    }
    expect(isStripeTestKey("sk_live_x")).toBe(false);
  });
});

describe("OwnKeySheet", () => {
  it("shows the last four only, clears the field, never echoes the key", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const KEY = "sk-or-v1-supersecretvalue-WXYZ";
    const onSave = vi.fn().mockResolvedValue({ last4: "WXYZ" });
    await act(async () =>
      createRoot(el).render(
        <OwnKeySheet
          vendors={[
            { id: "openrouter", label: "OpenRouter" },
            { id: "openai", label: "OpenAI" },
          ]}
          onSave={onSave}
          onClose={() => {}}
        />,
      ),
    );
    const input = el.querySelector("input[type=password]") as HTMLInputElement;
    expect(input).not.toBeNull();
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, KEY);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      el.querySelector("form")!.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    expect(onSave).toHaveBeenCalledWith({ vendor: "openrouter", key: KEY });
    expect(el.textContent).toContain("ending in WXYZ");
    expect(el.innerHTML).not.toContain(KEY);
    expect(
      (el.querySelector("input[type=password]") as HTMLInputElement).value,
    ).toBe("");
  });
  it("shows an already saved key as last four", () => {
    const out = renderToStaticMarkup(
      <OwnKeySheet
        vendors={[{ id: "openai", label: "OpenAI" }]}
        saved={{ vendor: "openai", last4: "1234" }}
        onSave={async () => ({ last4: "" })}
        onClose={() => {}}
      />,
    );
    expect(out).toContain("ending in 1234");
  });
});
