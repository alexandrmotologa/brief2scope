# `brief2scope`: Architecture, Engineering & Vercel Deployment Master Plan

> **Client Project Brief to Scoped Estimate, Ambiguity Risk Auditor & Milestone Kickoff Cockpit**  
> **Target Positioning:** AI Automation Architect, Solutions Engineering Lead, B2B SaaS & Agency Systems Engineer  
> **Ecosystem Synergy:** Distinct upstream pre-project scoping workbench (`0%` overlap with `redlinepilot` legal `.docx` redlining, `call2ops` meeting transcripts, `rfpforge` InfoSec questionnaires, and `hr-autopilot` internal HR ops)

---

## 1. Executive Summary & Strategic Positioning

### 1.1 Real-World Business Problem
Software agencies, digital product studios, and B2B consulting teams lose margin and delay deals at the scoping stage:
1. **Unstructured Client Briefs**: Prospects send 2-to-5-page PDFs, Notion exports, or messy emails mixing concrete feature requests with vague wishes (*"Make it fast and scalable with AI integrations"*).
2. **Hidden Scope Creep Traps**: Estimators miss unpriced compliance, migration, or third-party integration assumptions, leading to unprofitable fixed-price contracts.
3. **Manual Proposal & Kickoff Assembly**: Translating raw requirements into role-based effort breakdowns (Backend, Frontend, QA, PM), milestone billing schedules, printable SOW summaries, and team kickoff tasks takes 3 to 5 hours per lead.

### 1.2 Ecosystem Audit Across `B:\workgit` (`0%` Overlap)
An audit of the existing projects in `B:\workgit` confirms zero functional duplication:
- **`redlinepilot`**: Redlines existing legal `.docx` contracts against corporate negotiation playbooks using OpenXML tracked changes.
- **`call2ops`**: Compiles multi-speaker `.vtt` and `.srt` call transcripts into CRM, Linear, and `n8n` action payloads.
- **`rfpforge`**: Auto-responds to enterprise InfoSec and vendor compliance `.xlsx` or `.csv` questionnaires via cited RAG.
- **`formpilot`**: Ingests inbound lead emails and web forms into CRM deduplication and ICP scoring pipelines.
- **`hr-autopilot`**: Manages post-hire employee onboarding, leave overlap analysis, and exit payroll liquidation.
- **`hirescore`**: Evaluates pre-hire Job Descriptions against multi-CV candidate batches with blind review and interview slot scheduling.
- **`docudrift`**: Detects documentation drift across AST code diffs and opens synchronized GitHub PRs.
- **`sop2flow`**: Compiles natural-language operational SOPs into hardened `n8n` DAG workflows.
- **`brief2scope`** *(This Project)*: Operates strictly at the **pre-project commercial scoping and solutions engineering** stage. It transforms raw client product briefs (PDF/DOCX/TXT/EML/Email) into role-based WBS hour matrices (`FE`, `BE`, `AI`, `QA`, `PM`), surfaces ambiguity and scope-creep traps with one-click protective SOW assumption clauses, enforces a deterministic contingency buffer and gross margin guardrail (`>= 35%` default), checks weekly team capacity bottlenecks, drafts client clarification emails, splits payment milestones (`100%` invariant), and exports printable A4 Scope/SOW proposals with Outbox kickoff dispatches. Once scope is approved, contract legal redlining belongs to `redlinepilot` and post-kickoff meeting transcripts belong to `call2ops`.

### 1.3 Portfolio, GitHub & LinkedIn Positioning
- **GitHub Metadata Coupling (12 Topics across 4 dimensions)**:
  - *Primary Domain*: `solutions-engineering`, `project-scoping`, `agency-automation`
  - *Protocols / Formats*: `pdf-extraction`, `json-schema`, `markdown-export`
  - *Engineering Patterns*: `scope-creep-detection`, `human-in-the-loop`, `deterministic-fallback`
  - *Stack / Category*: `nextjs`, `typescript`, `supabase`
- **90-Second Demo Hook**: Upload a messy client PDF brief, instantly surface 4 unpriced scope-creep ambiguities, inspect role-by-role effort & gross margin calculations, adjust pricing tier or buffer, and click *Approve Proposal & Launch Kickoff* to emit Slack/Email/Webhook tasks.

---

## 2. System Architecture

```
+-----------------------------------------------------------------------+
|                    Client Brief Intake Layer                          |
|   Empty-Default Dropzone (PDF/DOCX/TXT, <=20k chars) + 3 Presets      |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|               Scope Extraction & Risk Analysis Engine                 |
|                                                                       |
|  +-----------------------------+     +-----------------------------+  |
|  | Document Parser             |---->| Deliverable & Risk Extractor|  |
|  | - unpdf / mammoth           |     | - Gemini Server Key / BYOK  |  |
|  | - RO / EN normalization     |     | - Zod strict schema         |  |
|  +-----------------------------+     | - Deterministic NLP fallback|  |
|                                      +-----------------------------+  |
|                                                    |                  |
|                                                    v                  |
|  +-----------------------------------------------------------------+  |
|  |         Deterministic Effort, Margin & Capacity Engine          |  |
|  |  - Role Hour Matrix (FE / BE / AI / QA / PM) * Rate Card        |  |
|  |  - Contingency Buffer by Risk Severity + Gross Margin Guardrail |  |
|  |  - Payment Milestone Split (Deposit / Beta / Go-Live)           |  |
|  +-----------------------------------------------------------------+  |
+-------------------------------------|---------------------------------+
                                      |
             +------------------------+------------------------+
             v                                                 v
+-------------------------------+         +-----------------------------+
|  Supabase Postgres + Outbox   |         |  Human Sign-Off & Exports   |
|  - Active Deals, Rate Cards   |         |  - Approve Scope / Request  |
|  - Team Weekly Capacity       |         |    Clarifications to Client |
|  - Slack / Email / Webhook    |         |  - A4 Proposal + CSV Matrix |
+-------------------------------+         +-----------------------------+
```

---

## 3. Mathematical, Algorithmic & Domain Rules

### 3.1 Deliverable Estimation & Risk Contingency Formula
Given extracted work packages $W = \{w_1, \dots, w_n\}$, each with role hours $h_{w,r}$ across roles $r \in \{\text{FE}, \text{BE}, \text{AI}, \text{QA}, \text{PM}\}$ and rate card cost/bill rates $(c_r, p_r)$:
- **Base Hours & Revenue**:
  $$H_{\text{base}} = \sum_{w,r} h_{w,r}, \qquad R_{\text{base}} = \sum_{w,r} h_{w,r} \cdot p_r$$
- **Ambiguity Contingency Multiplier**: Each detected ambiguity flag (`"missing_auth_spec"`, `"unbounded_ai_usage"`, `"legacy_data_migration"`, `"unclear_sla"`) adds severity weight $\alpha_j \in \{0.03, 0.06, 0.10\}$, capped at $0.25$:
  $$H_{\text{buffered}} = \lceil H_{\text{base}} \cdot (1 + \min(0.25, \sum \alpha_j)) \rceil$$
- **Gross Margin Guardrail**:
  $$\text{Margin\%} = \frac{R_{\text{quoted}} - \sum_{w,r} h_{w,r} \cdot c_r}{R_{\text{quoted}}} \cdot 100$$
  If $\text{Margin\%} < \text{policy.minMarginPercent}$ (default `35%`), verdict locks to `"NEEDS_PARTNER_APPROVAL"` and blocks auto-send.

### 3.2 Team Capacity Fit Check
Compares required weekly sprint hours against active studio capacity in Supabase (`teamCapacityHoursPerWeek - allocatedHours`). Flags `"CAPACITY_BOTTLENECK"` with earliest realistic start week if overloaded.

### 3.3 Security & Cost Guardrails
- `20,000`-char ceiling on brief PDF/DOCX/TXT/EML ingestion (`5 MB` max binary upload size); `12,000`-char limit on custom rate-card/notes inputs.
- Per-IP sliding-window rate limiting + SSRF-safe webhook validation (`/api/webhooks/dispatch`) blocking loopback, RFC 1918 private ranges, link-local metadata endpoints, and non-HTTPS schemes.

### 3.4 Edge Cases & Domain Invariants
- **Empty or Scanned-Image Briefs**: Rejects empty/whitespace briefs (`400`) and image-only PDFs with zero selectable text (`422`), guiding the operator to paste text or upload a text-based DOCX/TXT/EML file.
- **Zero-Hour Division Guard**: If an uploaded brief yields zero explicit feature modules, deterministic fallback seeds a minimum Discovery & Architecture package so $H_{\text{base}} > 0$ and Margin% never divides by zero.
- **Discount & Contingency Erosion Guard**: Supports discounts bounded to `[0%, 60%]` and tracks both base margin and risk-adjusted margin (when contingency buffer is absorbed internally instead of billed to the client). Whenever effective margin falls below `policy.minMarginPercent` (`35%` default), status locks to `"NEEDS_PARTNER_APPROVAL"` and disables auto-dispatch.
- **Milestone 100% Sum Invariant**: Payment milestones (`Deposit`, `Beta`, `Production`) must sum exactly to `100%`. Euro/USD amounts distribute rounding remainders onto the final milestone so sum of milestone amounts equals $R_{\text{quoted}}$ exactly.
- **Idempotent Clarification Clauses**: Inserting a protective SOW assumption clause from an ambiguity badge is idempotent per flag ID and updates the SOW preview immediately without duplicating clauses.
- **Capacity Bottleneck & Earliest Start Week**: When `requiredWeeklyHours > (teamCapacityHoursPerWeek - allocatedHours)`, flags `"CAPACITY_BOTTLENECK"` and computes the earliest week when expiring active deals free sufficient capacity.

## 4. Core Workflows, Human Gates & UI Routes

1. **`/` - Scoping Command Center**:
   - Clickable KPI cards: Proposals Pending Review, Total Scoped Pipeline (EUR), Risk Flags Caught, Hours Saved vs. Manual Scoping.
   - Autopilot vs. Human Responsibility Matrix + Audit Trail + Integration Outbox.
2. **`/scoping` - Brief Intake, Scope & Ambiguity Workbench**:
   - Starts empty with clear callout; supports real PDF/DOCX/TXT brief upload or 3 realistic studio presets (*FinTech Customer Portal*, *E-Commerce AI Catalog Sync*, *SaaS Multi-Tenant MVP*).
   - Left pane: Brief intake + editable rate card / currency (`EUR` / `USD`).
   - Right pane: Structured Work Breakdown Structure (WBS), Ambiguity & Scope-Creep Risk Badges, Margin Check (`>= 35%`), and **Clarification Questions Email Draft** for the client.
   - **Human Gate**: Adjust hours/discount -> *Request Client Clarification* or *Approve Scope & Generate SOW*.
3. **`/proposals` - Milestone Schedule, SOW Preview & Kickoff**:
   - Interactive payment milestone split (`30% Kickoff / 40% Beta / 30% Production`), printable A4 Proposal / SOW (`.txt` / `.md` / `.csv` WBS export), and *Approve & Launch Project Kickoff* button.
4. **`/capacity` - Studio Rate Cards, Team Capacity & Policy Rules**:
   - Manage role hourly bill/cost rates, minimum gross margin threshold, active client deals, and team allocation bars.

## 5. Additional High-Impact Features & UX Polish
- **One-Click "Insert Clarification Clause"**: For every ambiguity flag (e.g., *"Data migration format undefined"*), one click injects a protective exclusion clause directly into the SOW Assumptions section.
- **English-Only SaaS UI (`EN`)**: Clean international B2B studio interface without language-switcher boilerplate, while supporting brief ingestion across English and European client notes.
- **Authentic Product Chrome**: No `"2-Min Demo Guide"` drawer, no side Q&A chatbot drawer, and no `"Reset Demo"` button in the top navigation bar (session-scoped state in Supabase / `localStorage`, with optional sample reload tucked inside Settings).
- **Responsive & Accessible**: Verified `320px`-`1920px`, zero wrapped buttons, Escape/click-outside dialog dismissal, WCAG AA focus outlines (`0 Critical / 0 Serious`).

## 6. Directory Structure & Persistence

```text
B:\workgit\brief2scope\
├── src/
│   ├── app/
│   │   ├── page.tsx                         # Scoping Command Center
│   │   ├── scoping/page.tsx                 # Brief Upload, WBS & Ambiguity Detector
│   │   ├── proposals/page.tsx               # Milestones, SOW A4 Preview & Kickoff
│   │   ├── capacity/page.tsx                # Rate Cards, Studio Capacity & Policies
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── workspace/route.ts
│   │       ├── webhooks/dispatch/route.ts
│   │       └── ai/
│   │           ├── parse-brief-file/route.ts
│   │           └── analyze-brief/route.ts
│   ├── components/
│   │   ├── layout/                          # AppShell, SettingsModal
│   │   └── shared/                          # HitlBadge, ActionLoader, PrintableDoc, AuditOutbox
│   └── lib/
│       ├── ai/                              # client.ts, fallback.ts, rate-limit.ts, request-config.ts
│       ├── domain/                          # estimator.ts, risk-detector.ts, milestones.ts
│       ├── data/seed.ts                     # Studio rate cards, briefs & capacity seed
│       ├── storage/                         # types.ts, supabase-server.ts, local-store.ts, store.tsx
│       └── utils/                           # download.ts, security.ts
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── supabase_schema.sql
│   └── images/
├── tests/
├── .env.example
├── package.json
├── README.md
└── MASTER_PLAN.md
```

## 7. Implementation & Verification Roadmap

1. **Phase 1 - Estimation, Margin & Risk Engine (`src/lib/domain/`)**:
   - Build Zod contracts (`BriefInput`, `WorkPackageItem`, `AmbiguityFlag`, `ProposalRecord`, `RateCard`).
   - Implement `estimator.ts`, `risk-detector.ts` (deterministic ambiguity heuristics + assumption clause generator), and `milestones.ts`.
   - Write comprehensive Vitest unit tests verifying margin thresholds, contingency math, and capacity bottlenecks.
2. **Phase 2 - Dual AI Extraction & Security (`src/lib/ai/`, `src/app/api/`)**:
   - Implement PDF/DOCX/TXT brief parser (`/api/ai/parse-brief-file`) up to `20,000` chars.
   - Implement LLM + deterministic parser (`/api/ai/analyze-brief`), rate limiting, and anti-SSRF webhooks.
3. **Phase 3 - Persistence & Full App (`src/lib/storage/`, `src/app/`)**:
   - Wire isolated Supabase Postgres workspace sync + `localStorage` fallback.
   - Build all 4 interactive pages with printable A4 proposals, CSV WBS export, and Outbox events.
4. **Phase 4 - Verification, Launch & Video**:
   - Pass `vitest`, `tsc --noEmit`, `eslint`, `next build`, responsive audit, and `accesslumens` WCAG AA checks.
   - Push public GitHub repo with 12 topics, refreshed README screenshots/GIF, and deploy on Vercel + Supabase.
