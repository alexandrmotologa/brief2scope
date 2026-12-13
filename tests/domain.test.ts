import { describe, expect, it } from "vitest";
import {
  calculateEstimation,
  computeContingencyRate,
} from "../src/lib/domain/estimator";
import {
  buildMilestones,
  evaluateStudioCapacity,
  validateMilestonesSum,
} from "../src/lib/domain/milestones";
import {
  buildClarificationEmailDraft,
  detectAmbiguities,
} from "../src/lib/domain/risk-detector";
import {
  DEFAULT_POLICY,
  DEFAULT_RATE_CARDS,
  DEFAULT_STUDIO_DEALS,
} from "../src/lib/data/seed";
import type { WorkPackageItem } from "../src/lib/domain/types";

const SAMPLE_PACKAGES: WorkPackageItem[] = [
  {
    id: "wp_1",
    title: "Portal Frontend & Auth",
    module: "Core",
    description: "Login, navigation, and dashboard UI.",
    hours: { FE: 40, BE: 30, AI: 0, QA: 10, PM: 10 },
    rationale: "Baseline",
  },
  {
    id: "wp_2",
    title: "AI Pipeline",
    module: "AI",
    description: "Document extraction and RAG.",
    hours: { FE: 10, BE: 20, AI: 30, QA: 10, PM: 5 },
    rationale: "AI integration",
  },
];

describe("brief2scope domain engine", () => {
  it("caps ambiguity contingency rate at 0.25", () => {
    const rate = computeContingencyRate([
      { weight: 0.1 },
      { weight: 0.1 },
      { weight: 0.1 },
      { weight: 0.06 },
    ]);
    expect(rate).toBe(0.25);
  });

  it("locks proposal to NEEDS_PARTNER_APPROVAL when margin drops below 35%", () => {
    const flags = detectAmbiguities(
      "Need fast scalable login portal with AI chatbot and legacy CSV migration."
    );
    const healthy = calculateEstimation({
      workPackages: SAMPLE_PACKAGES,
      ambiguities: flags,
      rateCards: DEFAULT_RATE_CARDS,
      policy: DEFAULT_POLICY,
      currency: "EUR",
      discountPercent: 0,
      includeBufferInPrice: true,
    });
    expect(healthy.effectiveMarginPercent).toBeGreaterThanOrEqual(35);
    expect(healthy.marginVerdict).toBe("HEALTHY");
    expect(healthy.canAutoSend).toBe(true);

    const eroded = calculateEstimation({
      workPackages: SAMPLE_PACKAGES,
      ambiguities: flags,
      rateCards: DEFAULT_RATE_CARDS,
      policy: DEFAULT_POLICY,
      currency: "EUR",
      discountPercent: 30,
      includeBufferInPrice: true,
    });
    expect(eroded.effectiveMarginPercent).toBeLessThan(35);
    expect(eroded.marginVerdict).toBe("NEEDS_PARTNER_APPROVAL");
    expect(eroded.canAutoSend).toBe(false);
  });

  it("handles currency conversion to USD cleanly", () => {
    const eur = calculateEstimation({
      workPackages: SAMPLE_PACKAGES,
      ambiguities: [],
      rateCards: DEFAULT_RATE_CARDS,
      policy: DEFAULT_POLICY,
      currency: "EUR",
      discountPercent: 0,
      includeBufferInPrice: true,
    });
    const usd = calculateEstimation({
      workPackages: SAMPLE_PACKAGES,
      ambiguities: [],
      rateCards: DEFAULT_RATE_CARDS,
      policy: DEFAULT_POLICY,
      currency: "USD",
      discountPercent: 0,
      includeBufferInPrice: true,
    });
    expect(usd.quotedRevenue).toBeCloseTo(
      eur.quotedRevenue * DEFAULT_POLICY.fxUsdPerEur,
      0
    );
  });

  it("enforces exact 100% milestone sum and zero rounding drift", () => {
    const quote = 18347.33;
    const milestones = buildMilestones(quote);
    const check = validateMilestonesSum(milestones);
    expect(check.valid).toBe(true);
    expect(check.totalPercentage).toBe(100);

    const totalAmount = milestones.reduce((s, m) => s + m.amount, 0);
    expect(Math.round(totalAmount * 100) / 100).toBe(quote);
  });

  it("detects capacity bottleneck and earliest start week when sprint overloads studio", () => {
    // Total studio capacity is 80+80+40+40+40 = 280h/week.
    // Week 1 active deals consume 95 + 110 = 205h -> 75h available.
    // Deal 1 finishes after Week 3, freeing 170h/week from Week 4 onward -> 120h/week fits starting Week 4.
    const cap = evaluateStudioCapacity({
      bufferedHours: 480,
      sprintWeeks: 4,
      rateCards: DEFAULT_RATE_CARDS,
      deals: DEFAULT_STUDIO_DEALS,
    });
    expect(cap.status).toBe("CAPACITY_BOTTLENECK");
    expect(cap.availableWeeklyHours).toBe(75);
    expect(cap.requiredWeeklyHours).toBe(120);
    expect(cap.earliestStartWeek).toBe(4);
  });

  it("flags per-role bottleneck even when total studio weekly hours look free", () => {
    const cap = evaluateStudioCapacity({
      bufferedHours: 200,
      sprintWeeks: 2,
      rateCards: DEFAULT_RATE_CARDS,
      deals: [],
      roleBreakdown: [
        { role: "FE", label: "Frontend", hours: 20, billRate: 95, costRate: 48, revenue: 1900, cost: 960 },
        { role: "BE", label: "Backend", hours: 20, billRate: 110, costRate: 55, revenue: 2200, cost: 1100 },
        { role: "AI", label: "AI", hours: 100, billRate: 135, costRate: 68, revenue: 13500, cost: 6800 },
        { role: "QA", label: "QA", hours: 10, billRate: 75, costRate: 36, revenue: 750, cost: 360 },
        { role: "PM", label: "PM", hours: 10, billRate: 90, costRate: 44, revenue: 900, cost: 440 },
      ],
      contingencyRate: 0.1,
    });
    expect(cap.availableWeeklyHours).toBe(280);
    expect(cap.requiredWeeklyHours).toBe(100);
    expect(cap.status).toBe("CAPACITY_BOTTLENECK");
    expect(cap.roleBottlenecks).toHaveLength(1);
    expect(cap.roleBottlenecks[0]?.role).toBe("AI");
    expect(cap.roleBottlenecks[0]?.requiredWeeklyHours).toBe(55);
  });

  it("detects multiple scope-creep traps and drafts client clarification email", () => {
    const text =
      "We need a fast scalable portal with user login, Stripe API integration, AI copilot, and historical CSV data migration.";
    const flags = detectAmbiguities(text);
    const codes = flags.map((f) => f.code);
    expect(codes).toContain("missing_auth_spec");
    expect(codes).toContain("unbounded_ai_usage");
    expect(codes).toContain("legacy_data_migration");
    expect(codes).toContain("unclear_sla");
    expect(codes).toContain("undefined_third_party_api");

    const email = buildClarificationEmailDraft({
      clientName: "Acme Corp",
      projectTitle: "Customer Hub",
      ambiguities: flags,
    });
    expect(email).toContain("Acme Corp");
    expect(email).toContain("Customer Hub");
    expect(email).toContain("1.");
  });
});
