# brief2scope

Client project brief to scoped Work Breakdown Structure (WBS), ambiguity risk auditor, gross margin guard, studio capacity check, and printable A4 Statement of Work cockpit.

<p>
  <a href="https://brief2scope.vercel.app">Live Demo</a> &bull;
  <a href="docs/ARCHITECTURE.md">Architecture</a> &bull;
  <a href="docs/API.md">API Reference</a> &bull;
  <a href="docs/supabase_schema.sql">Supabase Schema</a> &bull;
  <a href="LICENSE">MIT License</a>
</p>

## Why brief2scope

Software agencies and solutions engineering teams lose margin during pre-sales scoping when client briefs arrive as unstructured PDFs, DOCX attachments, or email threads.

`brief2scope` turns raw briefs into structured delivery plans with deterministic financial guardrails:

1. **Multi-format brief intake**: Extracts text from `.pdf`, `.docx`, `.txt`, `.md`, and `.eml` files up to `20,000` characters (`5 MB` upload cap), rejecting empty or scanned image-only PDFs with actionable errors.
2. **Role-based WBS decomposition**: Breaks requirements into work packages with hour estimates across `FE`, `BE`, `AI`, `QA`, and `PM` roles, using server or BYOK LLM extraction (`Gemini`, `OpenAI`, `Anthropic`) validated by Zod with an automatic deterministic parser fallback.
3. **Ambiguity and scope-creep detection**: Flags unpriced assumptions such as missing authentication specs, unbounded AI token usage, legacy data migration, unclear SLAs, and undefined third-party APIs. Each flag carries a severity weight (`+3%`, `+6%`, or `+10%`, capped at `+25%`), a client clarification question, and a one-click protective SOW assumption clause.
4. **Gross margin guardrail**: Evaluates both base margin and risk-adjusted margin against cost and bill rates (`EUR` / `USD`). Any quote falling below the configured minimum margin threshold (`35%` default) locks to `NEEDS_PARTNER_APPROVAL` and blocks auto-dispatch.
5. **Studio weekly capacity check**: Compares sprint weekly demand against active studio deals and weekly team velocity, surfacing `CAPACITY_BOTTLENECK` warnings with the earliest realistic start week.
6. **Client clarification email, A4 SOW, and Outbox kickoff**: Generates ready-to-send client clarification emails, a `100%`-balanced payment milestone schedule (`Deposit`, `Beta`, `Production`), printable A4 SOW documents, CSV WBS exports, and SSRF-validated webhook/Slack/Email Outbox dispatches.

## Ecosystem Positioning (`0%` Overlap)

Audited across `B:\workgit` to keep clean separation across adjacent tools:

| Project | Stage & Input | Core Output |
| :--- | :--- | :--- |
| `redlinepilot` | Post-scope legal `.docx` contracts | OpenXML tracked-change redlines against clause playbooks |
| `call2ops` | Post-call `.vtt` / `.srt` transcripts | Policy-checked CRM, Linear, and `n8n` action payloads |
| `rfpforge` | Enterprise `.xlsx` / `.csv` InfoSec questionnaires | RAG-cited compliance spreadsheet responses |
| `formpilot` | Inbound sales lead emails & web forms | Deduplicated CRM records and ICP qualification scores |
| `hr-autopilot` | Post-hire employee lifecycle | Onboarding kits, leave overlap checks, and exit payroll |
| `hirescore` | Pre-hire JD and candidate CVs | Evidence-cited candidate rubrics and `.ics` interview slots |
| **`brief2scope`** | **Pre-project client product briefs** | **Role WBS, scope-creep flags, 35% margin gate, capacity check & A4 SOW** |

## Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5.8
- **Styling & Icons**: Tailwind CSS v4, Phosphor Icons, Plus Jakarta Sans & JetBrains Mono via `next/font`
- **Parsing & Validation**: `unpdf` (PDF), `mammoth` (DOCX), `zod` (strict runtime schemas)
- **Persistence**: Isolated Supabase Postgres (`brief2scope_*` tables with header-verified RLS) with automatic `localStorage` fallback
- **Testing**: Vitest unit and domain contract suite

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. All core workflows (file upload, deterministic scope analysis, margin checks, capacity bottlenecks, A4 print view, and CSV/Markdown/Text exports) run without external API keys.

## Verification Commands

```bash
npm run test
npm run typecheck
npm run lint
npm run build
```

## License

MIT. See [LICENSE](LICENSE).
