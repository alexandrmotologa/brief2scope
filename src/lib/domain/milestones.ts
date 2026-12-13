import { roundMoney } from "./estimator";
import type {
  CapacityCheck,
  EstimationSummary,
  MilestoneItem,
  RoleCode,
  RoleRate,
  StudioDeal,
} from "./types";

export const DEFAULT_MILESTONE_TEMPLATES = [
  {
    id: "ms_deposit",
    label: "Deposit / Kickoff",
    percentage: 30,
    dueTrigger: "Upon SOW signature and sprint kickoff",
  },
  {
    id: "ms_beta",
    label: "Beta / Staging Delivery",
    percentage: 40,
    dueTrigger: "Upon staging environment deployment and UAT start",
  },
  {
    id: "ms_production",
    label: "Production / Go-Live",
    percentage: 30,
    dueTrigger: "Upon production release and final acceptance sign-off",
  },
] as const;

export function buildMilestones(
  quotedRevenue: number,
  templates: Array<{
    id: string;
    label: string;
    percentage: number;
    dueTrigger: string;
  }> = [...DEFAULT_MILESTONE_TEMPLATES]
): MilestoneItem[] {
  const safeTemplates =
    templates.length > 0 ? templates : [...DEFAULT_MILESTONE_TEMPLATES];
  const totalPct = safeTemplates.reduce((sum, m) => sum + m.percentage, 0);

  // Normalize percentages cleanly if caller passes non-100 values
  const normalized = safeTemplates.map((m, idx) => {
    if (totalPct === 100) return m.percentage;
    if (totalPct <= 0) {
      return idx === safeTemplates.length - 1 ? 100 : 0;
    }
    return Math.round((m.percentage / totalPct) * 100);
  });

  // Guarantee exact 100% sum on the final milestone
  const pctSumWithoutLast = normalized
    .slice(0, -1)
    .reduce((sum, p) => sum + p, 0);
  if (normalized.length > 0) {
    normalized[normalized.length - 1] = Math.max(0, 100 - pctSumWithoutLast);
  }

  let runningAmount = 0;
  return safeTemplates.map((item, idx) => {
    const pct = normalized[idx];
    const isLast = idx === safeTemplates.length - 1;
    const amount = isLast
      ? roundMoney(Math.max(0, quotedRevenue - runningAmount))
      : roundMoney((quotedRevenue * pct) / 100);
    runningAmount = roundMoney(runningAmount + amount);

    return {
      id: item.id,
      label: item.label,
      percentage: pct,
      amount,
      dueTrigger: item.dueTrigger,
    };
  });
}

export function validateMilestonesSum(milestones: MilestoneItem[]): {
  valid: boolean;
  totalPercentage: number;
} {
  const totalPercentage =
    Math.round(milestones.reduce((acc, m) => acc + m.percentage, 0) * 100) / 100;
  return {
    valid: Math.abs(totalPercentage - 100) < 0.01,
    totalPercentage,
  };
}

export function evaluateStudioCapacity(params: {
  bufferedHours: number;
  sprintWeeks: number;
  rateCards: RoleRate[];
  deals: StudioDeal[];
  roleBreakdown?: EstimationSummary["roleBreakdown"];
  contingencyRate?: number;
}): CapacityCheck {
  const sprintWeeks = Math.max(1, params.sprintWeeks);
  const totalStudioWeeklyHours = params.rateCards.reduce(
    (sum, card) => sum + Math.max(0, card.weeklyCapacityHours),
    0
  );

  const activeDeals = params.deals.filter((d) => d.status === "ACTIVE");
  const allocatedAtWeek1 = activeDeals
    .filter((d) => d.startWeek <= 1 && d.endWeek >= 1)
    .reduce((sum, d) => sum + Math.max(0, d.weeklyHours), 0);

  const availableWeeklyHours = Math.max(
    0,
    Math.round((totalStudioWeeklyHours - allocatedAtWeek1) * 10) / 10
  );
  const requiredWeeklyHours =
    Math.round((params.bufferedHours / sprintWeeks) * 10) / 10;

  // Check per-role weekly demand against individual role capacity
  const roleBottlenecks: Array<{
    role: RoleCode;
    requiredWeeklyHours: number;
    weeklyCapacityHours: number;
  }> = [];

  if (params.roleBreakdown) {
    const rateMap = new Map(params.rateCards.map((c) => [c.role, c]));
    const multiplier = 1 + Math.max(0, params.contingencyRate ?? 0);
    for (const item of params.roleBreakdown) {
      const cap = rateMap.get(item.role)?.weeklyCapacityHours ?? 0;
      const reqPerWeek =
        Math.round(((item.hours * multiplier) / sprintWeeks) * 10) / 10;
      if (reqPerWeek > cap && item.hours > 0) {
        roleBottlenecks.push({
          role: item.role,
          requiredWeeklyHours: reqPerWeek,
          weeklyCapacityHours: cap,
        });
      }
    }
  }

  let earliestStartWeek = 1;
  if (requiredWeeklyHours > availableWeeklyHours) {
    for (let startWeek = 2; startWeek <= 26; startWeek++) {
      let fitsWholeSprint = true;
      for (let offset = 0; offset < sprintWeeks; offset++) {
        const w = startWeek + offset;
        const allocatedInWeek = activeDeals
          .filter((d) => d.startWeek <= w && d.endWeek >= w)
          .reduce((sum, d) => sum + Math.max(0, d.weeklyHours), 0);
        if (totalStudioWeeklyHours - allocatedInWeek < requiredWeeklyHours) {
          fitsWholeSprint = false;
          break;
        }
      }
      if (fitsWholeSprint) {
        earliestStartWeek = startWeek;
        break;
      }
      if (startWeek === 26) {
        earliestStartWeek = 27;
      }
    }
  }

  const overageHoursPerWeek = Math.max(
    0,
    Math.round((requiredWeeklyHours - availableWeeklyHours) * 10) / 10
  );

  const hasBottleneck =
    requiredWeeklyHours > availableWeeklyHours || roleBottlenecks.length > 0;

  return {
    totalStudioWeeklyHours,
    allocatedWeeklyHours: allocatedAtWeek1,
    availableWeeklyHours,
    requiredWeeklyHours,
    sprintWeeks,
    status: hasBottleneck ? "CAPACITY_BOTTLENECK" : "FIT",
    earliestStartWeek,
    overageHoursPerWeek,
    roleBottlenecks,
  };
}
