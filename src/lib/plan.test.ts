import {
  describe,
  expect,
  it } from "vitest";
import type { PlanSummary } from "./domain";
import {
  isTrialRunning,
  localizedPlanName,
  monthlyPriceCents,
  planAccess,
  planChangeWarnings,
  planStateOf,
  usageLevel,
  usagePercent,
} from "./plan";

describe("usageLevel", () => {
  it.each([
    [0, 50, "ok"],
    [39, 50, "ok"],
    [40, 50, "near"],
    [49, 50, "near"],
    [50, 50, "reached"],
    [60, 50, "reached"],
    [0, 0, "reached"],
    [5000, null, "ok"],
  ] as const)("reads %i of %s as %s", (used, limit, level) => {
    expect(usageLevel({ used, limit })).toBe(level);
  });
});

describe("usagePercent", () => {
  it.each([
    [0, 50, 0],
    [25, 50, 50],
    [60, 50, 100],
    [0, 0, 100],
    [12, null, 0],
  ] as const)("fills %i of %s as %i", (used, limit, percent) => {
    expect(usagePercent({ used, limit })).toBe(percent);
  });
});

function summaryWith(overrides: Partial<PlanSummary>): PlanSummary {
  return {
    plan: {
      id: 2,
      key: "counter",
      name: "Mostrador",
      priceCents: 19900,
      maxCustomers: 300,
      maxUsers: 3,
      maxDevices: 1,
      historyDays: 365,
      imagesEnabled: true,
      exportsEnabled: true,
      brandingEnabled: true,
      aiEnabled: false,
      aiMessagesMonth: 0,
      trialDays: 0,
      isDefault: false,
    },
    trialEndsAt: null,
    trialActive: false,
    canChangePlan: false,
    unitPriceCents: null,
    usage: { customers: { used: 0, limit: 300 }, users: { used: 1, limit: 3 } },
    ...overrides,
  };
}

describe("monthlyPriceCents", () => {
  it("prefers the agreed price over the catalog price", () => {
    expect(monthlyPriceCents(summaryWith({ unitPriceCents: 15000 }))).toBe(15000);
  });

  it("keeps an agreed price of zero", () => {
    expect(monthlyPriceCents(summaryWith({ unitPriceCents: 0 }))).toBe(0);
  });

  it("falls back to the catalog price without an agreed one", () => {
    expect(monthlyPriceCents(summaryWith({}))).toBe(19900);
  });

  it("shows the effective plan price once a trial has a date", () => {
    expect(monthlyPriceCents(summaryWith({ trialEndsAt: "2026-11-01T00:00:00Z", unitPriceCents: 39900 }))).toBe(19900);
  });
});

describe("isTrialRunning", () => {
  const now = new Date("2026-11-26T12:00:00Z");

  it("is running before the end date", () => {
    expect(isTrialRunning("2026-12-25T12:00:00Z", now)).toBe(true);
  });

  it("is over after the end date", () => {
    expect(isTrialRunning("2026-11-01T12:00:00Z", now)).toBe(false);
  });

  it("is not running without a trial", () => {
    expect(isTrialRunning(null, now)).toBe(false);
  });
});

describe("planChangeWarnings", () => {
  const free = {
    ...summaryWith({}).plan,
    id: 1,
    key: "free",
    name: "Gratis",
    priceCents: 0,
    maxCustomers: 50,
    maxUsers: 2,
    historyDays: 60,
    imagesEnabled: false,
    exportsEnabled: false,
    brandingEnabled: false,
  };
  const unlimited = { ...summaryWith({}).plan, id: 3, maxCustomers: null, maxUsers: null, historyDays: null };

  it("warns about nothing when the new plan covers everything", () => {
    expect(planChangeWarnings(summaryWith({}), unlimited)).toEqual([]);
  });

  it("lists what a smaller plan takes away", () => {
    const summary = summaryWith({
      trialActive: true,
      usage: { customers: { used: 80, limit: 300 }, users: { used: 3, limit: 3 } },
    });
    const current = {
      ...summary,
      plan: { ...summary.plan, historyDays: null, imagesEnabled: true, exportsEnabled: true, brandingEnabled: true },
    };

    expect(planChangeWarnings(current, free)).toEqual([
      { kind: "trialEnds" },
      { kind: "customersOver", used: 80, limit: 50 },
      { kind: "usersOver", used: 3, limit: 2 },
      { kind: "imagesLost" },
      { kind: "exportsLost" },
      { kind: "brandingLost" },
      { kind: "historyShorter" },
    ]);
  });

  it("accepts a usage that exactly fills the new limits", () => {
    const summary = summaryWith({ usage: { customers: { used: 50, limit: 300 }, users: { used: 2, limit: 3 } } });
    const current = { ...summary, plan: { ...free, id: 2 } };

    expect(planChangeWarnings(current, free)).toEqual([]);
  });
});

describe("localizedPlanName", () => {
  const translate = (key: string) => `translated ${key}`;

  it.each(["free", "counter", "business", "chain"])("translates the %s plan by its key", (key) => {
    expect(localizedPlanName({ key, name: "Nombre del API" }, translate)).toBe(`translated ${key}`);
  });

  it.each(["enterprise", ""])("keeps the API name for the unknown key %j", (key) => {
    expect(localizedPlanName({ key, name: "Corporativo" }, translate)).toBe("Corporativo");
  });
});

describe("planAccess", () => {
  const base = {
    id: 1,
    maxDevices: 0,
    aiMessagesMonth: 0,
    trialDays: 0,
    isDefault: false,
  };
  const free = {
    ...base,
    key: "free",
    name: "Gratis",
    priceCents: 0,
    maxCustomers: 50,
    maxUsers: 2,
    historyDays: 60,
    imagesEnabled: false,
    exportsEnabled: false,
    brandingEnabled: false,
    aiEnabled: false,
  };
  const counter = {
    ...free,
    key: "counter",
    name: "Mostrador",
    priceCents: 19_900,
    maxCustomers: 300,
    maxUsers: 3,
    historyDays: 365,
    imagesEnabled: true,
    exportsEnabled: true,
    brandingEnabled: true,
  };
  const full = { ...counter, key: "business", name: "Negocio", priceCents: 39_900, maxCustomers: null, maxUsers: 8, historyDays: null, aiEnabled: true };
  const catalog = [full, free, counter];
  const state = {
    features: { images: false, exports: false, branding: false, ai: false },
    usage: { customers: { used: 50, limit: 50 }, users: { used: 1, limit: 2 } },
    historyDays: 60,
  };

  it("locks what the plan lacks and names the cheapest plan that unlocks it", () => {
    const access = planAccess(state, catalog);

    expect(access.locks).toEqual({
      images: { upgrade: { key: "counter", name: "Mostrador" } },
      exports: { upgrade: { key: "counter", name: "Mostrador" } },
      branding: { upgrade: { key: "counter", name: "Mostrador" } },
      ai: { upgrade: { key: "business", name: "Negocio" } },
      customers: { upgrade: { key: "counter", name: "Mostrador" } },
    });
    expect(access.historyDays).toBe(60);
  });

  it("skips plans whose limit would still be full", () => {
    const access = planAccess({ ...state, usage: { customers: { used: 300, limit: 300 }, users: { used: 8, limit: 8 } } }, catalog);

    expect(access.locks.customers).toEqual({ upgrade: { key: "business", name: "Negocio" } });
    expect(access.locks.users).toEqual({ upgrade: null });
  });

  it("locks nothing when everything is included and there is room", () => {
    const included = { images: true, exports: true, branding: true, ai: true };

    expect(planAccess({ features: included, usage: null, historyDays: null }, catalog)).toEqual({ locks: {}, historyDays: null });
  });

  it("reads the same state from the plan summary", () => {
    const usage = { customers: { used: 3, limit: 50 }, users: { used: 2, limit: 2 } };

    expect(
      planStateOf({ plan: free, trialEndsAt: null, trialActive: false, canChangePlan: false, unitPriceCents: null, usage }),
    ).toEqual({ features: { images: false, exports: false, branding: false, ai: false }, usage, historyDays: 60 });
  });
});
