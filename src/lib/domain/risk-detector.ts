import {
  SEVERITY_WEIGHTS,
  type AmbiguityCode,
  type AmbiguityFlag,
  type AmbiguitySeverity,
} from "./types";

interface RiskPatternRule {
  code: AmbiguityCode;
  title: string;
  severity: AmbiguitySeverity;
  triggerRegex: RegExp;
  clarifiedRegex?: RegExp;
  riskExplanation: string;
  clarificationQuestion: string;
  suggestedClause: string;
}

const RISK_RULES: RiskPatternRule[] = [
  {
    code: "missing_auth_spec",
    title: "Authentication & RBAC Scope Unspecified",
    severity: "high",
    triggerRegex:
      /\b(login|auth|sso|rbac|roles?|permissions?|oauth|saml|okta|access control|conturi|autentificare)\b/i,
    clarifiedRegex: /\b(auth0|clerk|cognito|oidc|saml 2\.0|supabase auth)\b/i,
    riskExplanation:
      "Mentions user accounts or access control without specifying identity provider, SSO protocol (SAML/OIDC), or granular role matrix.",
    clarificationQuestion:
      "Which identity provider and protocols are required (email/password, Google OAuth, or enterprise SAML/Okta), and how many distinct permission roles exist?",
    suggestedClause:
      "Authentication covers standard email/password and OAuth2 login for up to 3 user roles; enterprise SAML/SCIM provisioning is excluded unless scoped separately.",
  },
  {
    code: "unbounded_ai_usage",
    title: "Unbounded AI / LLM Usage & Latency Budget",
    severity: "high",
    triggerRegex:
      /\b(ai|llm|gpt|gemini|claude|rag|vector|chatbot|copilot|embeddings|smart|inteligent|automatizare ai)\b/i,
    clarifiedRegex: /\b(token cap|monthly quota|eval dataset|guardrails)\b/i,
    riskExplanation:
      "Requests AI features without defining monthly token budgets, evaluation accuracy thresholds, or fallback behavior when models fail.",
    clarificationQuestion:
      "What expected monthly document/query volume should the AI pipeline handle, and who covers upstream LLM token billing?",
    suggestedClause:
      "Client provides and funds production LLM API keys; delivery includes deterministic fallback handling and does not warrant model accuracy above an agreed evaluation sample.",
  },
  {
    code: "legacy_data_migration",
    title: "Legacy Data Migration Format Undefined",
    severity: "high",
    triggerRegex:
      /\b(migrat|import|legacy|csv|excel|spreadsheet|erp|old database|historical data|export vechi|date istorice)\b/i,
    clarifiedRegex: /\b(provided csv schema|clean json dump|etl mapping signed)\b/i,
    riskExplanation:
      "Includes historical data import without schema samples, deduplication rules, or record volume caps.",
    clarificationQuestion:
      "In what format will legacy records be supplied, how many rows require import, and will your team clean duplicates before handoff?",
    suggestedClause:
      "Data migration covers a single import pass from a client-cleaned CSV/JSON template matching the agreed schema; manual data cleansing is billed as Time & Materials.",
  },
  {
    code: "unclear_sla",
    title: "Vague Performance, Scale & Uptime SLA",
    severity: "medium",
    triggerRegex:
      /\b(fast|scalable|high availability|99\.9|real[- ]?time|instant|zero downtime|enterprise scale|rapid|performant)\b/i,
    clarifiedRegex: /\b(p95 under \d+ms|concurrent users:\s*\d+)\b/i,
    riskExplanation:
      "Uses subjective performance terms ('fast', 'scalable', 'real-time') without concrete concurrency targets or p95 latency budgets.",
    clarificationQuestion:
      "What peak concurrent user count and p95 response latency target apply at launch, and is 99.5% standard cloud uptime sufficient for Phase 1?",
    suggestedClause:
      "Phase 1 targets up to 500 concurrent users and standard managed-cloud availability (99.5%); active-active multi-region failover is out of scope.",
  },
  {
    code: "undefined_third_party_api",
    title: "Third-Party Integration Specs & Sandbox Missing",
    severity: "medium",
    triggerRegex:
      /\b(stripe|sap|salesforce|hubspot|shopify|webhook|erp|crm|payment|billing|third[- ]party|api integration|integrare)\b/i,
    clarifiedRegex: /\b(openapi spec attached|sandbox credentials ready)\b/i,
    riskExplanation:
      "Requires external system integrations without confirming sandbox credentials, API rate limits, or webhook reliability.",
    clarificationQuestion:
      "Are sandbox API credentials and documentation available before Sprint 1 kickoff for every third-party integration?",
    suggestedClause:
      "Timeline assumes client delivers working third-party sandbox credentials and API documentation at least 5 business days before the integration sprint.",
  },
  {
    code: "missing_acceptance_criteria",
    title: "Open-Ended Deliverables Without Acceptance Gate",
    severity: "low",
    triggerRegex:
      /\b(dashboard|portal|admin panel|analytics|reporting|notifications|workflow|panou|rapoarte)\b/i,
    clarifiedRegex: /\b(uat sign-off window|max \d+ revision)\b/i,
    riskExplanation:
      "Lists broad UI deliverables without bounding the number of custom charts, exports, or UAT revision cycles.",
    clarificationQuestion:
      "How many stakeholder UAT review rounds should be included per milestone, and which exact KPI reports are required for go-live?",
    suggestedClause:
      "Each milestone includes up to 2 consolidated UAT feedback rounds within 5 business days of staging delivery; additional design iterations require a change order.",
  },
  {
    code: "multi_tenant_isolation_gap",
    title: "Multi-Tenant Isolation & Residency Unspecified",
    severity: "medium",
    triggerRegex:
      /\b(multi[- ]?tenant|workspaces?|organizations?|gdpr|eu hosting|data residency|b2b saas|chiriasi)\b/i,
    clarifiedRegex: /\b(row[- ]level security|eu-central-1)\b/i,
    riskExplanation:
      "Implies B2B multi-organization accounts or GDPR compliance without specifying row-level isolation vs. dedicated databases or region pinning.",
    clarificationQuestion:
      "Is logical row-level tenant isolation in a single EU region acceptable, or do enterprise buyers require dedicated single-tenant schemas?",
    suggestedClause:
      "Multi-tenancy uses logical workspace isolation with PostgreSQL Row-Level Security hosted in an EU region; dedicated per-customer databases are excluded.",
  },
  {
    code: "mobile_responsive_scope_gap",
    title: "Mobile Native vs. Responsive Web Ambiguity",
    severity: "low",
    triggerRegex:
      /\b(mobile|ios|android|tablet|app store|offline|telefon|aplicatie mobila)\b/i,
    clarifiedRegex: /\b(responsive web only|pwa excluded|react native)\b/i,
    riskExplanation:
      "Mentions mobile usage without clarifying whether responsive web views suffice or native iOS/Android App Store builds are expected.",
    clarificationQuestion:
      "Should mobile support be delivered as responsive web views in the browser, or are native iOS/Android store packages expected?",
    suggestedClause:
      "Mobile support covers responsive browser layouts down to 375px width; native iOS/Android binaries and offline sync are excluded.",
  },
];

function extractMatchingQuote(text: string, regex: RegExp): string {
  const sentences = text
    .replace(/\r\n/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sentence of sentences) {
    if (regex.test(sentence)) {
      return sentence.length > 220 ? `${sentence.slice(0, 217)}...` : sentence;
    }
  }
  return text.slice(0, 160).trim();
}

export function detectAmbiguities(briefText: string): AmbiguityFlag[] {
  const flags: AmbiguityFlag[] = [];

  for (const rule of RISK_RULES) {
    if (!rule.triggerRegex.test(briefText)) {
      continue;
    }
    if (rule.clarifiedRegex && rule.clarifiedRegex.test(briefText)) {
      continue;
    }

    flags.push({
      id: `amb_${rule.code}`,
      code: rule.code,
      title: rule.title,
      severity: rule.severity,
      weight: SEVERITY_WEIGHTS[rule.severity],
      evidenceQuote: extractMatchingQuote(briefText, rule.triggerRegex),
      riskExplanation: rule.riskExplanation,
      clarificationQuestion: rule.clarificationQuestion,
      suggestedClause: rule.suggestedClause,
    });
  }

  // Always guarantee at least one actionable hygiene flag if brief is super terse
  if (flags.length === 0 && briefText.trim().length < 280) {
    const fallbackRule = RISK_RULES[5];
    flags.push({
      id: `amb_${fallbackRule.code}`,
      code: fallbackRule.code,
      title: fallbackRule.title,
      severity: fallbackRule.severity,
      weight: SEVERITY_WEIGHTS[fallbackRule.severity],
      evidenceQuote: briefText.trim().slice(0, 180),
      riskExplanation:
        "Short brief omits explicit acceptance criteria and UAT revision bounds.",
      clarificationQuestion: fallbackRule.clarificationQuestion,
      suggestedClause: fallbackRule.suggestedClause,
    });
  }

  return flags;
}

export function buildClarificationEmailDraft(params: {
  clientName: string;
  projectTitle: string;
  ambiguities: AmbiguityFlag[];
}): string {
  const greetingName = params.clientName || "Team";
  if (params.ambiguities.length === 0) {
    return [
      `Subject: Scope Confirmation - ${params.projectTitle}`,
      "",
      `Hi ${greetingName},`,
      "",
      `Thank you for sharing the project brief for ${params.projectTitle}. Our engineering team reviewed the requirements and confirmed the scope is clear enough to proceed with the Statement of Work.`,
      "",
      "Best regards,",
      "Solutions Engineering Team",
    ].join("\n");
  }

  const questionsBlock = params.ambiguities
    .map((flag, idx) => `${idx + 1}. [${flag.title}] ${flag.clarificationQuestion}`)
    .join("\n");

  return [
    `Subject: Scope Clarifications Before Fixed-Price Quote - ${params.projectTitle}`,
    "",
    `Hi ${greetingName},`,
    "",
    `Thank you for sending over the brief for ${params.projectTitle}. To lock an accurate fixed-price estimate and protect your launch timeline, could you clarify the following ${params.ambiguities.length} item(s) before we finalize the Statement of Work?`,
    "",
    questionsBlock,
    "",
    "Once confirmed, we will finalize the milestone schedule and kickoff dates.",
    "",
    "Best regards,",
    "Solutions Engineering Team",
  ].join("\n");
}
