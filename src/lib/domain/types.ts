import { z } from "zod";

export const ROLE_CODES = ["FE", "BE", "AI", "QA", "PM"] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

export const CURRENCIES = ["EUR", "USD"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const AMBIGUITY_CODES = [
  "missing_auth_spec",
  "unbounded_ai_usage",
  "legacy_data_migration",
  "unclear_sla",
  "undefined_third_party_api",
  "missing_acceptance_criteria",
  "multi_tenant_isolation_gap",
  "mobile_responsive_scope_gap",
] as const;
export type AmbiguityCode = (typeof AMBIGUITY_CODES)[number];

export const AMBIGUITY_SEVERITIES = ["low", "medium", "high"] as const;
export type AmbiguitySeverity = (typeof AMBIGUITY_SEVERITIES)[number];

export const SEVERITY_WEIGHTS: Record<AmbiguitySeverity, number> = {
  low: 0.03,
  medium: 0.06,
  high: 0.1,
};

export const RoleHoursSchema = z.object({
  FE: z.number().min(0).max(2000),
  BE: z.number().min(0).max(2000),
  AI: z.number().min(0).max(2000),
  QA: z.number().min(0).max(2000),
  PM: z.number().min(0).max(2000),
});
export type RoleHours = z.infer<typeof RoleHoursSchema>;

export const RoleRateSchema = z.object({
  role: z.enum(ROLE_CODES),
  label: z.string().min(1).max(60),
  billRateEur: z.number().min(10).max(1000),
  costRateEur: z.number().min(5).max(800),
  weeklyCapacityHours: z.number().min(0).max(400),
});
export type RoleRate = z.infer<typeof RoleRateSchema>;

export const WorkPackageItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2).max(140),
  module: z.string().min(1).max(80),
  description: z.string().min(2).max(500),
  hours: RoleHoursSchema,
  rationale: z.string().max(300).default(""),
});
export type WorkPackageItem = z.infer<typeof WorkPackageItemSchema>;

export const AmbiguityFlagSchema = z.object({
  id: z.string().min(1),
  code: z.enum(AMBIGUITY_CODES),
  title: z.string().min(2).max(140),
  severity: z.enum(AMBIGUITY_SEVERITIES),
  weight: z.number().min(0.01).max(0.25),
  evidenceQuote: z.string().min(1).max(400),
  riskExplanation: z.string().min(2).max(400),
  clarificationQuestion: z.string().min(2).max(400),
  suggestedClause: z.string().min(5).max(500),
});
export type AmbiguityFlag = z.infer<typeof AmbiguityFlagSchema>;

export const SOWAssumptionSchema = z.object({
  id: z.string().min(1),
  sourceFlagId: z.string().nullable().default(null),
  sourceCode: z.string().nullable().default(null),
  clause: z.string().min(5).max(600),
});
export type SOWAssumption = z.infer<typeof SOWAssumptionSchema>;

export const MilestoneItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(100),
  percentage: z.number().min(0).max(100),
  amount: z.number().min(0),
  dueTrigger: z.string().min(1).max(200),
});
export type MilestoneItem = z.infer<typeof MilestoneItemSchema>;

export const StudioPolicySchema = z.object({
  minMarginPercent: z.number().min(10).max(80).default(35),
  maxContingencyRate: z.number().min(0.05).max(0.5).default(0.25),
  fxUsdPerEur: z.number().min(0.5).max(2.5).default(1.08),
  defaultSprintWeeks: z.number().int().min(1).max(52).default(6),
  autoSendBlockedBelowMinMargin: z.boolean().default(true),
});
export type StudioPolicy = z.infer<typeof StudioPolicySchema>;

export const StudioDealSchema = z.object({
  id: z.string().min(1),
  clientName: z.string().min(1).max(120),
  projectName: z.string().min(1).max(140),
  weeklyHours: z.number().min(0).max(1000),
  startWeek: z.number().int().min(1).max(52),
  endWeek: z.number().int().min(1).max(52),
  status: z.enum(["ACTIVE", "TENTATIVE", "COMPLETED"]),
});
export type StudioDeal = z.infer<typeof StudioDealSchema>;

export const ProposalStatusSchema = z.enum([
  "DRAFT",
  "CLARIFICATION_REQUESTED",
  "NEEDS_PARTNER_APPROVAL",
  "APPROVED",
  "KICKOFF_LAUNCHED",
]);
export type ProposalStatus = z.infer<typeof ProposalStatusSchema>;

export const EstimationSummarySchema = z.object({
  currency: z.enum(CURRENCIES),
  roleBreakdown: z.array(
    z.object({
      role: z.enum(ROLE_CODES),
      label: z.string(),
      hours: z.number(),
      billRate: z.number(),
      costRate: z.number(),
      revenue: z.number(),
      cost: z.number(),
    })
  ),
  baseHours: z.number(),
  contingencyRate: z.number(),
  bufferHours: z.number(),
  bufferedHours: z.number(),
  baseRevenue: z.number(),
  bufferRevenue: z.number(),
  grossRevenueBeforeDiscount: z.number(),
  discountPercent: z.number(),
  quotedRevenue: z.number(),
  baseCost: z.number(),
  bufferedCost: z.number(),
  baseMarginPercent: z.number(),
  effectiveMarginPercent: z.number(),
  minMarginPercent: z.number(),
  marginVerdict: z.enum(["HEALTHY", "NEEDS_PARTNER_APPROVAL"]),
  canAutoSend: z.boolean(),
});
export type EstimationSummary = z.infer<typeof EstimationSummarySchema>;

export const CapacityCheckSchema = z.object({
  totalStudioWeeklyHours: z.number(),
  allocatedWeeklyHours: z.number(),
  availableWeeklyHours: z.number(),
  requiredWeeklyHours: z.number(),
  sprintWeeks: z.number(),
  status: z.enum(["FIT", "CAPACITY_BOTTLENECK"]),
  earliestStartWeek: z.number().int().min(1),
  overageHoursPerWeek: z.number(),
  roleBottlenecks: z
    .array(
      z.object({
        role: z.enum(ROLE_CODES),
        requiredWeeklyHours: z.number(),
        weeklyCapacityHours: z.number(),
      })
    )
    .default([]),
});
export type CapacityCheck = z.infer<typeof CapacityCheckSchema>;

export const ProposalRecordSchema = z.object({
  id: z.string().min(1),
  clientName: z.string().min(1).max(140),
  projectTitle: z.string().min(1).max(160),
  summary: z.string().max(1200).default(""),
  briefText: z.string().min(10).max(20000),
  currency: z.enum(CURRENCIES),
  discountPercent: z.number().min(0).max(60),
  includeBufferInPrice: z.boolean(),
  sprintWeeks: z.number().int().min(1).max(52).default(6),
  workPackages: z.array(WorkPackageItemSchema).min(1),
  ambiguities: z.array(AmbiguityFlagSchema),
  assumptions: z.array(SOWAssumptionSchema),
  milestones: z.array(MilestoneItemSchema).min(1),
  clarificationEmail: z.string().max(8000),
  totals: EstimationSummarySchema,
  capacityCheck: CapacityCheckSchema.optional(),
  status: ProposalStatusSchema,
  analysisSource: z.enum(["llm", "deterministic"]).default("deterministic"),
  analysisProvider: z.string().default("deterministic"),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProposalRecord = z.infer<typeof ProposalRecordSchema>;

export const AuditEntrySchema = z.object({
  id: z.string().min(1),
  actor: z.string().min(1).max(80),
  action: z.string().min(1).max(80),
  targetId: z.string().default(""),
  summary: z.string().min(1).max(400),
  createdAt: z.string(),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export const OutboxEventSchema = z.object({
  id: z.string().min(1),
  channel: z.enum(["SLACK", "EMAIL", "WEBHOOK"]),
  recipient: z.string().min(1).max(240),
  payload: z.record(z.unknown()),
  status: z.enum(["QUEUED", "SENT", "FAILED"]),
  createdAt: z.string(),
});
export type OutboxEvent = z.infer<typeof OutboxEventSchema>;

export const WorkspaceStateSchema = z.object({
  workspaceId: z.string().min(1),
  version: z.number().int().min(1),
  currency: z.enum(CURRENCIES),
  policy: StudioPolicySchema,
  rateCards: z.array(RoleRateSchema).length(5),
  proposals: z.array(ProposalRecordSchema),
  activeProposalId: z.string().nullable(),
  deals: z.array(StudioDealSchema),
  auditLog: z.array(AuditEntrySchema),
  outbox: z.array(OutboxEventSchema),
  metrics: z.object({
    manualHoursPerBrief: z.number().default(4.0),
    hoursSavedTotal: z.number().default(0),
  }),
});
export type WorkspaceState = z.infer<typeof WorkspaceStateSchema>;

export const BriefAnalyzeRequestSchema = z.object({
  briefText: z
    .string()
    .trim()
    .min(10, "Brief text must contain at least 10 characters.")
    .max(20000, "Brief text exceeds the 20,000 character limit."),
  clientName: z.string().trim().max(140).optional(),
  projectTitle: z.string().trim().max(160).optional(),
  currency: z.enum(CURRENCIES).default("EUR"),
  discountPercent: z.number().min(0).max(60).default(0),
  includeBufferInPrice: z.boolean().default(true),
  sprintWeeks: z.number().int().min(1).max(52).default(6),
  rateCards: z.array(RoleRateSchema).length(5).optional(),
  policy: StudioPolicySchema.optional(),
});
export type BriefAnalyzeRequest = z.infer<typeof BriefAnalyzeRequestSchema>;
