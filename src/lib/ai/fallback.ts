import {
  buildClarificationEmailDraft,
  detectAmbiguities,
} from "@/lib/domain/risk-detector";
import type { AmbiguityFlag, WorkPackageItem } from "@/lib/domain/types";

interface ModuleHeuristic {
  id: string;
  title: string;
  module: string;
  description: string;
  pattern: RegExp;
  hours: { FE: number; BE: number; AI: number; QA: number; PM: number };
  rationale: string;
}

const MODULE_HEURISTICS: ModuleHeuristic[] = [
  {
    id: "auth_rbac",
    title: "Authentication, SSO & Role-Based Access",
    module: "Identity & Security",
    description:
      "User authentication flows, session security, organization roles, and protected API route guards.",
    pattern:
      /\b(login|auth|sso|rbac|roles?|permissions?|oauth|saml|okta|access|conturi|autentificare)\b/i,
    hours: { FE: 20, BE: 28, AI: 0, QA: 10, PM: 6 },
    rationale: "Includes login UI, token validation, and RBAC permission guards.",
  },
  {
    id: "dashboard_ui",
    title: "Interactive Dashboard, Tables & Exports",
    module: "Client UI & Reporting",
    description:
      "Primary operational dashboard, filterable data tables, detail panels, and CSV/PDF export actions.",
    pattern:
      /\b(dashboard|portal|admin|analytics|reporting|export|csv|pdf|statements|panou|rapoarte)\b/i,
    hours: { FE: 42, BE: 24, AI: 0, QA: 14, PM: 8 },
    rationale: "Responsive tables, tabular financial formatting, and document exports.",
  },
  {
    id: "ai_workflow",
    title: "AI Pipeline, Prompt Guardrails & Fallback",
    module: "AI Workflows",
    description:
      "Structured LLM extraction or RAG pipeline with Zod schema validation and deterministic fallback.",
    pattern:
      /\b(ai|llm|gpt|gemini|claude|rag|vector|embeddings|ocr|chatbot|copilot|assistant|automatizare)\b/i,
    hours: { FE: 16, BE: 18, AI: 34, QA: 12, PM: 6 },
    rationale: "Covers schema-constrained inference, eval harness, and fallback routing.",
  },
  {
    id: "external_integrations",
    title: "Third-Party API & Webhook Integrations",
    module: "Integrations",
    description:
      "External REST/webhook connectors (billing, CRM, ERP, Shopify/Stripe) with idempotency and retries.",
    pattern:
      /\b(stripe|shopify|sap|salesforce|hubspot|crm|erp|webhook|billing|payment|api integration|integrare)\b/i,
    hours: { FE: 8, BE: 36, AI: 0, QA: 14, PM: 6 },
    rationale: "Includes signature verification, retry queue, and sandbox testing.",
  },
  {
    id: "data_migration",
    title: "Historical Data Migration & Validation",
    module: "Data Migration",
    description:
      "ETL import pipeline for legacy CSV/Excel records with schema validation and dry-run reporting.",
    pattern:
      /\b(migrat|import|legacy|historical|spreadsheet|excel|ledgers|export vechi|date istorice)\b/i,
    hours: { FE: 6, BE: 26, AI: 0, QA: 12, PM: 4 },
    rationale: "Assumes client-supplied template with automated validation report.",
  },
  {
    id: "multi_tenant",
    title: "Multi-Tenant Isolation & Compliance Layer",
    module: "Platform Architecture",
    description:
      "Workspace isolation, PostgreSQL Row-Level Security policies, audit logs, and GDPR controls.",
    pattern:
      /\b(multi[- ]?tenant|workspace|organization|gdpr|residency|audit|compliance|chiriasi)\b/i,
    hours: { FE: 14, BE: 30, AI: 0, QA: 10, PM: 6 },
    rationale: "Tenant-scoped schema guards and immutable audit events.",
  },
  {
    id: "notifications_mobile",
    title: "Responsive Mobile Views & Alert Dispatch",
    module: "Experience & Alerts",
    description:
      "Mobile-first responsive layout down to 375px plus transactional email/alert notifications.",
    pattern:
      /\b(mobile|tablet|responsive|alert|notification|email|slack|sms|notificari|telefon)\b/i,
    hours: { FE: 22, BE: 14, AI: 0, QA: 10, PM: 4 },
    rationale: "Cross-viewport layout verification and outbound notification templates.",
  },
];

export interface ParsedBriefResult {
  clientName: string;
  projectTitle: string;
  summary: string;
  workPackages: WorkPackageItem[];
  ambiguities: AmbiguityFlag[];
  clarificationEmail: string;
}

function extractClientAndTitle(
  briefText: string,
  overrideClient?: string,
  overrideTitle?: string
): { clientName: string; projectTitle: string } {
  const lines = briefText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let clientName = overrideClient?.trim() || "";
  let projectTitle = overrideTitle?.trim() || "";

  for (const line of lines.slice(0, 12)) {
    if (!clientName) {
      const clientMatch = line.match(/^(?:client|company|organization|account)\s*:\s*(.+)$/i);
      if (clientMatch?.[1]) {
        clientName = clientMatch[1].trim().slice(0, 100);
      } else {
        const fromMatch = line.match(/^from\s*:\s*([^<\n]+)/i);
        if (fromMatch?.[1]) {
          clientName = fromMatch[1].trim().slice(0, 100);
        }
      }
    }
    if (!projectTitle) {
      const projMatch = line.match(/^(?:project|subject|initiative|scope)\s*:\s*(.+)$/i);
      if (projMatch?.[1]) {
        projectTitle = projMatch[1].trim().slice(0, 120);
      }
    }
  }

  if (!clientName) {
    clientName = "Prospective Client";
  }

  if (!projectTitle) {
    const firstSentence = lines.find((l) => l.length > 12 && !l.includes(":")) || lines[0] || "Custom Software Delivery";
    projectTitle = firstSentence.replace(/^#+\s*/, "").slice(0, 90);
  }

  return { clientName, projectTitle };
}

export function parseBriefDeterministically(
  briefText: string,
  overrides?: { clientName?: string; projectTitle?: string }
): ParsedBriefResult {
  const { clientName, projectTitle } = extractClientAndTitle(
    briefText,
    overrides?.clientName,
    overrides?.projectTitle
  );

  const matchedPackages: WorkPackageItem[] = [];

  for (const rule of MODULE_HEURISTICS) {
    if (rule.pattern.test(briefText)) {
      matchedPackages.push({
        id: `wp_${rule.id}`,
        title: rule.title,
        module: rule.module,
        description: rule.description,
        hours: { ...rule.hours },
        rationale: rule.rationale,
      });
    }
  }

  // Always guarantee at least Discovery & Core Architecture so H_base > 0
  if (matchedPackages.length === 0) {
    matchedPackages.push({
      id: "wp_discovery_core",
      title: "Discovery, System Architecture & Core MVP",
      module: "Foundation",
      description:
        "Technical specification, database schema design, core web UI shell, and CI/CD staging setup.",
      hours: { FE: 24, BE: 28, AI: 0, QA: 10, PM: 8 },
      rationale: "Baseline delivery package when brief lacks explicit module keywords.",
    });
  } else {
    matchedPackages.unshift({
      id: "wp_architecture_setup",
      title: "Solution Architecture & Staging Setup",
      module: "Foundation",
      description:
        "Technical architecture blueprint, repository setup, CI/CD pipeline, and environment configuration.",
      hours: { FE: 8, BE: 14, AI: 0, QA: 6, PM: 6 },
      rationale: "Fixed project setup and release engineering overhead.",
    });
  }

  const ambiguities = detectAmbiguities(briefText);
  const clarificationEmail = buildClarificationEmailDraft({
    clientName,
    projectTitle,
    ambiguities,
  });

  const totalBaseHours = matchedPackages.reduce(
    (sum, wp) =>
      sum + wp.hours.FE + wp.hours.BE + wp.hours.AI + wp.hours.QA + wp.hours.PM,
    0
  );

  return {
    clientName,
    projectTitle,
    summary: `Deterministic scope breakdown for ${clientName}: ${matchedPackages.length} work packages (${totalBaseHours} base hours) and ${ambiguities.length} ambiguity checks flagged.`,
    workPackages: matchedPackages,
    ambiguities,
    clarificationEmail,
  };
}
