import { calculateEstimation } from "@/lib/domain/estimator";
import { buildMilestones, evaluateStudioCapacity } from "@/lib/domain/milestones";
import {
  buildClarificationEmailDraft,
  detectAmbiguities,
} from "@/lib/domain/risk-detector";
import type {
  ProposalRecord,
  RoleRate,
  StudioDeal,
  StudioPolicy,
  WorkPackageItem,
  WorkspaceState,
} from "@/lib/domain/types";

export const DEFAULT_POLICY: StudioPolicy = {
  minMarginPercent: 35,
  maxContingencyRate: 0.25,
  fxUsdPerEur: 1.08,
  defaultSprintWeeks: 6,
  autoSendBlockedBelowMinMargin: true,
};

export const DEFAULT_RATE_CARDS: RoleRate[] = [
  {
    role: "FE",
    label: "Frontend Engineer",
    billRateEur: 95,
    costRateEur: 48,
    weeklyCapacityHours: 80,
  },
  {
    role: "BE",
    label: "Backend / API Engineer",
    billRateEur: 110,
    costRateEur: 55,
    weeklyCapacityHours: 80,
  },
  {
    role: "AI",
    label: "AI / ML Engineer",
    billRateEur: 135,
    costRateEur: 68,
    weeklyCapacityHours: 40,
  },
  {
    role: "QA",
    label: "QA & Automation",
    billRateEur: 75,
    costRateEur: 36,
    weeklyCapacityHours: 40,
  },
  {
    role: "PM",
    label: "Solutions & Delivery PM",
    billRateEur: 90,
    costRateEur: 44,
    weeklyCapacityHours: 40,
  },
];

export interface BriefPreset {
  id: string;
  label: string;
  clientName: string;
  projectTitle: string;
  sprintWeeks: number;
  briefText: string;
}

export const BRIEF_PRESETS: BriefPreset[] = [
  {
    id: "preset_fintech_portal",
    label: "FinTech Customer Portal",
    clientName: "NordicPay Partners",
    projectTitle: "FinTech B2B Customer & Treasury Portal",
    sprintWeeks: 6,
    briefText: `Client: NordicPay Partners
Project: FinTech B2B Customer & Treasury Portal

We need a fast and scalable customer portal for our corporate treasury clients across the EU.
Core requirements:
1. User login with RBAC permissions for CFOs, Finance Analysts, and Auditors.
2. Live dashboard displaying multi-currency balances, FX settlements, and downloadable PDF statements.
3. Integration with our core banking API and Stripe billing webhooks for subscription invoicing.
4. Automated AI assistant inside the dashboard so clients can ask natural-language questions about their transaction history.
5. Legacy data migration of 5 years of customer CSV ledgers from our previous ERP system before go-live.
6. Mobile access for executives reviewing approvals on the road.
Target timeline: 6 weeks to production with zero downtime.`,
  },
  {
    id: "preset_ecommerce_ai",
    label: "E-Commerce AI Catalog Sync",
    clientName: "Veloce Retail Group",
    projectTitle: "E-Commerce AI Catalog & ERP Enrichment Engine",
    sprintWeeks: 5,
    briefText: `Client: Veloce Retail Group
Project: E-Commerce AI Catalog & ERP Enrichment Engine

From: Elena Vance <elena@veloceretail.eu>
Subject: Brief for AI product catalog enrichment

We run a 45,000-SKU European retail store on Shopify Plus and SAP ERP.
We want to build an internal operations app that:
- Syncs product feeds daily via Shopify and SAP APIs.
- Uses an LLM pipeline to rewrite product descriptions into English and German, tag attributes, and generate vector embeddings for semantic search.
- Provides a review dashboard for merchandisers to approve or reject AI edits in bulk.
- Imports historical supplier spreadsheets (Excel/CSV) with legacy SKU mappings.
- Includes multi-tenant workspace separation for 3 regional brand teams and role-based login.
Please keep the system responsive and scalable for peak seasonal drops.`,
  },
  {
    id: "preset_saas_mvp",
    label: "SaaS Multi-Tenant MVP",
    clientName: "Kestrel Logistics Tech",
    projectTitle: "Multi-Tenant Fleet Compliance SaaS MVP",
    sprintWeeks: 6,
    briefText: `Client: Kestrel Logistics Tech
Project: Multi-Tenant Fleet Compliance SaaS MVP

We are launching a B2B SaaS platform for European freight operators to manage driver compliance documents and automated dispatch alerts.
Scope overview:
- Multi-tenant organization workspaces with EU data residency (GDPR compliant) and role-based authentication.
- Document intake workflow supporting PDF/DOCX driver certificates with AI OCR extraction and expiry alerts.
- Admin reporting portal with compliance readiness scores and CSV exports.
- Webhook and HubSpot CRM synchronization when new fleet operators onboard.
- Responsive web experience usable on tablets in dispatch offices.`,
  },
];

export const DEFAULT_STUDIO_DEALS: StudioDeal[] = [
  {
    id: "deal_1",
    clientName: "Helios Energy",
    projectName: "Grid Telemetry Dashboard",
    weeklyHours: 95,
    startWeek: 1,
    endWeek: 3,
    status: "ACTIVE",
  },
  {
    id: "deal_2",
    clientName: "Vanguard Med",
    projectName: "Clinical Intake Workflow",
    weeklyHours: 110,
    startWeek: 1,
    endWeek: 4,
    status: "ACTIVE",
  },
  {
    id: "deal_3",
    clientName: "Baltic Freight",
    projectName: "EDI Customs Connector",
    weeklyHours: 45,
    startWeek: 2,
    endWeek: 6,
    status: "TENTATIVE",
  },
];

function buildSeedProposal(params: {
  id: string;
  preset: BriefPreset;
  workPackages: WorkPackageItem[];
  discountPercent: number;
  status: ProposalRecord["status"];
  createdAt: string;
}): ProposalRecord {
  const ambiguities = detectAmbiguities(params.preset.briefText);
  const estimation = calculateEstimation({
    workPackages: params.workPackages,
    ambiguities,
    rateCards: DEFAULT_RATE_CARDS,
    policy: DEFAULT_POLICY,
    currency: "EUR",
    discountPercent: params.discountPercent,
    includeBufferInPrice: true,
  });

  const milestones = buildMilestones(estimation.quotedRevenue);
  const capacityCheck = evaluateStudioCapacity({
    bufferedHours: estimation.bufferedHours,
    sprintWeeks: params.preset.sprintWeeks,
    rateCards: DEFAULT_RATE_CARDS,
    deals: DEFAULT_STUDIO_DEALS,
    roleBreakdown: estimation.roleBreakdown,
    contingencyRate: estimation.contingencyRate,
  });

  const clarificationEmail = buildClarificationEmailDraft({
    clientName: params.preset.clientName,
    projectTitle: params.preset.projectTitle,
    ambiguities,
  });

  const finalStatus =
    estimation.marginVerdict === "NEEDS_PARTNER_APPROVAL"
      ? "NEEDS_PARTNER_APPROVAL"
      : params.status;

  return {
    id: params.id,
    clientName: params.preset.clientName,
    projectTitle: params.preset.projectTitle,
    summary: `Scoped ${params.workPackages.length} work packages across FE, BE, AI, QA, and PM with ${ambiguities.length} ambiguity flags detected.`,
    briefText: params.preset.briefText,
    currency: "EUR",
    discountPercent: params.discountPercent,
    includeBufferInPrice: true,
    sprintWeeks: params.preset.sprintWeeks,
    workPackages: params.workPackages,
    ambiguities,
    assumptions: ambiguities.slice(0, 2).map((flag, idx) => ({
      id: `asm_seed_${params.id}_${idx}`,
      sourceFlagId: flag.id,
      sourceCode: flag.code,
      clause: flag.suggestedClause,
    })),
    milestones,
    clarificationEmail,
    totals: estimation,
    capacityCheck,
    status: finalStatus,
    analysisSource: "deterministic",
    analysisProvider: "deterministic",
    createdAt: params.createdAt,
    updatedAt: params.createdAt,
  };
}

export function createInitialWorkspaceState(workspaceId = "b2s_default"): WorkspaceState {
  const p1 = buildSeedProposal({
    id: "prop_nordicpay",
    preset: BRIEF_PRESETS[0],
    discountPercent: 0,
    status: "CLARIFICATION_REQUESTED",
    createdAt: "2026-12-10T09:30:00.000Z",
    workPackages: [
      {
        id: "wp_np_1",
        title: "Authentication, RBAC & Session Security",
        module: "Identity & Access",
        description: "Multi-role login, session management, audit trail, and role permission guards for CFO/Analyst/Auditor.",
        hours: { FE: 24, BE: 32, AI: 0, QA: 12, PM: 6 },
        rationale: "Standard OAuth2 + 3-role RBAC baseline.",
      },
      {
        id: "wp_np_2",
        title: "Multi-Currency Treasury Dashboard & PDF Export",
        module: "Client Portal UI",
        description: "Responsive balance overview, FX settlement table, and server-rendered PDF statement export.",
        hours: { FE: 44, BE: 28, AI: 0, QA: 16, PM: 8 },
        rationale: "Includes tabular numeric formatting and statement generation.",
      },
      {
        id: "wp_np_3",
        title: "Core Banking & Stripe Webhook Integration",
        module: "External Integrations",
        description: "Idempotent webhook ingestion, core banking settlement sync, and retry queues.",
        hours: { FE: 8, BE: 40, AI: 0, QA: 14, PM: 6 },
        rationale: "Requires sandbox credentials and webhook signature verification.",
      },
      {
        id: "wp_np_4",
        title: "Treasury Q&A Copilot & Transaction Search",
        module: "AI Workflows",
        description: "Schema-validated natural-language query layer over ledger records with deterministic fallback.",
        hours: { FE: 16, BE: 16, AI: 32, QA: 10, PM: 4 },
        rationale: "Bounded query context with strict read-only ledger access.",
      },
      {
        id: "wp_np_5",
        title: "Historical CSV Ledger Migration Pipeline",
        module: "Data Migration",
        description: "Validation script, deduplication checks, and dry-run import for 5-year historical CSV ledgers.",
        hours: { FE: 4, BE: 24, AI: 0, QA: 12, PM: 4 },
        rationale: "Assumes client provides cleaned CSV matching agreed template.",
      },
    ],
  });

  const p2 = buildSeedProposal({
    id: "prop_kestrel",
    preset: BRIEF_PRESETS[2],
    discountPercent: 26,
    status: "APPROVED",
    createdAt: "2026-12-11T14:15:00.000Z",
    workPackages: [
      {
        id: "wp_ks_1",
        title: "Multi-Tenant Workspace & RLS Foundation",
        module: "Core Platform",
        description: "Organization isolation, EU data residency setup, and role-based access control.",
        hours: { FE: 20, BE: 34, AI: 0, QA: 10, PM: 6 },
        rationale: "PostgreSQL RLS with workspace-scoped policies.",
      },
      {
        id: "wp_ks_2",
        title: "Compliance Certificate OCR & Expiry Alerts",
        module: "Document AI",
        description: "PDF/DOCX certificate parsing, structured expiry extraction, and automated dispatch alert rules.",
        hours: { FE: 18, BE: 22, AI: 28, QA: 12, PM: 6 },
        rationale: "Includes deterministic parser fallback for clean documents.",
      },
      {
        id: "wp_ks_3",
        title: "Dispatch Admin Portal & HubSpot Sync",
        module: "Operations & CRM",
        description: "Compliance readiness scoreboards, CSV exports, and outbound HubSpot onboarding webhooks.",
        hours: { FE: 30, BE: 24, AI: 0, QA: 12, PM: 6 },
        rationale: "Responsive layout down to tablet/mobile breakpoints.",
      },
    ],
  });

  return {
    workspaceId,
    version: 1,
    currency: "EUR",
    policy: DEFAULT_POLICY,
    rateCards: DEFAULT_RATE_CARDS,
    proposals: [p1, p2],
    activeProposalId: p1.id,
    deals: DEFAULT_STUDIO_DEALS,
    auditLog: [
      {
        id: "aud_1",
        actor: "Solutions Lead",
        action: "SCOPE_ANALYZED",
        targetId: p1.id,
        summary: `Analyzed ${p1.projectTitle} (${p1.totals.bufferedHours}h buffered, ${p1.ambiguities.length} risk flags).`,
        createdAt: "2026-12-10T09:30:00.000Z",
      },
      {
        id: "aud_2",
        actor: "Margin Guard",
        action: "PARTNER_LOCK_TRIGGERED",
        targetId: p2.id,
        summary: `${p2.projectTitle} locked for Partner Approval (${p2.totals.effectiveMarginPercent}% margin < ${DEFAULT_POLICY.minMarginPercent}% threshold due to ${p2.discountPercent}% discount).`,
        createdAt: "2026-12-11T14:15:00.000Z",
      },
    ],
    outbox: [
      {
        id: "out_1",
        channel: "EMAIL",
        recipient: "treasury-ops@nordicpay.example",
        payload: {
          subject: `Scope Clarifications Before Fixed-Price Quote - ${p1.projectTitle}`,
          questionCount: p1.ambiguities.length,
        },
        status: "QUEUED",
        createdAt: "2026-12-10T09:35:00.000Z",
      },
    ],
    metrics: {
      manualHoursPerBrief: 4.0,
      hoursSavedTotal: 7.4,
    },
  };
}
