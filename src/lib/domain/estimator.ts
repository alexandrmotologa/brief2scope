import {
  ROLE_CODES,
  type AmbiguityFlag,
  type CurrencyCode,
  type EstimationSummary,
  type RoleCode,
  type RoleRate,
  type StudioPolicy,
  type WorkPackageItem,
} from "./types";

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function roundPercent(value: number): number {
  return Math.round(value * 10) / 10;
}

export function convertFromEur(
  amountEur: number,
  currency: CurrencyCode,
  fxUsdPerEur: number
): number {
  if (currency === "EUR") return roundMoney(amountEur);
  return roundMoney(amountEur * fxUsdPerEur);
}

export function computeContingencyRate(
  ambiguities: Pick<AmbiguityFlag, "weight">[],
  maxContingencyRate = 0.25
): number {
  const sum = ambiguities.reduce((acc, item) => acc + Math.max(0, item.weight), 0);
  return Math.round(Math.min(maxContingencyRate, sum) * 1000) / 1000;
}

export interface CalculateEstimationInput {
  workPackages: WorkPackageItem[];
  ambiguities: Pick<AmbiguityFlag, "weight">[];
  rateCards: RoleRate[];
  policy: StudioPolicy;
  currency: CurrencyCode;
  discountPercent: number;
  includeBufferInPrice: boolean;
}

export function calculateEstimation(input: CalculateEstimationInput): EstimationSummary {
  const rateMap = new Map<RoleCode, RoleRate>();
  for (const card of input.rateCards) {
    rateMap.set(card.role, card);
  }

  const boundedDiscount = Math.min(60, Math.max(0, input.discountPercent));
  const fx = input.currency === "USD" ? input.policy.fxUsdPerEur : 1;

  const roleTotals: Record<RoleCode, number> = {
    FE: 0,
    BE: 0,
    AI: 0,
    QA: 0,
    PM: 0,
  };

  for (const pkg of input.workPackages) {
    for (const role of ROLE_CODES) {
      roleTotals[role] += Math.max(0, pkg.hours[role] ?? 0);
    }
  }

  let baseHours = 0;
  let baseRevenue = 0;
  let baseCost = 0;

  const roleBreakdown = ROLE_CODES.map((role) => {
    const card = rateMap.get(role) ?? {
      role,
      label: role,
      billRateEur: 95,
      costRateEur: 45,
      weeklyCapacityHours: 40,
    };
    const hours = Math.round(roleTotals[role] * 10) / 10;
    const billRate = roundMoney(card.billRateEur * fx);
    const costRate = roundMoney(card.costRateEur * fx);
    const revenue = roundMoney(hours * billRate);
    const cost = roundMoney(hours * costRate);

    baseHours += hours;
    baseRevenue += revenue;
    baseCost += cost;

    return {
      role,
      label: card.label,
      hours,
      billRate,
      costRate,
      revenue,
      cost,
    };
  });

  baseHours = Math.round(baseHours * 10) / 10;
  baseRevenue = roundMoney(baseRevenue);
  baseCost = roundMoney(baseCost);

  const contingencyRate = computeContingencyRate(
    input.ambiguities,
    input.policy.maxContingencyRate
  );
  const bufferedHours = Math.ceil(baseHours * (1 + contingencyRate));
  const bufferHours = Math.max(0, bufferedHours - Math.round(baseHours));

  const blendedBillRate = baseHours > 0 ? baseRevenue / baseHours : 0;
  const blendedCostRate = baseHours > 0 ? baseCost / baseHours : 0;

  const bufferRevenue = roundMoney(bufferHours * blendedBillRate);
  const bufferedCost = roundMoney(baseCost + bufferHours * blendedCostRate);

  const grossRevenueBeforeDiscount = input.includeBufferInPrice
    ? roundMoney(baseRevenue + bufferRevenue)
    : baseRevenue;

  const quotedRevenue = roundMoney(
    grossRevenueBeforeDiscount * (1 - boundedDiscount / 100)
  );

  // Guard against division by zero if quoted revenue is 0
  const baseMarginPercent =
    quotedRevenue > 0
      ? roundPercent(((quotedRevenue - baseCost) / quotedRevenue) * 100)
      : 0;

  // When buffer is absorbed internally (not billed), evaluate margin against buffered delivery cost
  const deliveryCostForMargin = input.includeBufferInPrice ? bufferedCost : bufferedCost;
  const effectiveMarginPercent =
    quotedRevenue > 0
      ? roundPercent(((quotedRevenue - deliveryCostForMargin) / quotedRevenue) * 100)
      : 0;

  const marginVerdict =
    effectiveMarginPercent < input.policy.minMarginPercent || quotedRevenue <= 0
      ? "NEEDS_PARTNER_APPROVAL"
      : "HEALTHY";

  const canAutoSend =
    marginVerdict === "HEALTHY" || !input.policy.autoSendBlockedBelowMinMargin;

  return {
    currency: input.currency,
    roleBreakdown,
    baseHours,
    contingencyRate,
    bufferHours,
    bufferedHours,
    baseRevenue,
    bufferRevenue,
    grossRevenueBeforeDiscount,
    discountPercent: boundedDiscount,
    quotedRevenue,
    baseCost,
    bufferedCost,
    baseMarginPercent,
    effectiveMarginPercent,
    minMarginPercent: input.policy.minMarginPercent,
    marginVerdict,
    canAutoSend,
  };
}
