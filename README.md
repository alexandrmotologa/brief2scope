<p align="center">
  <img src="docs/images/logo.png?raw=true" alt="brief2scope Architect Owl Logo" width="130" style="border-radius: 24px;" />
</p>

<h1 align="center">brief2scope</h1>

<p align="center">
  Client project brief to role-based Work Breakdown Structure (WBS), scope-creep risk auditor, 35% gross margin guard, studio capacity check, and printable A4 Statement of Work cockpit.
</p>

<p align="center">
  <a href="https://brief2scope.vercel.app">Live Demo</a> &bull;
  <a href="docs/ARCHITECTURE.md">Architecture</a> &bull;
  <a href="docs/API.md">API Reference</a> &bull;
  <a href="docs/supabase_schema.sql">Supabase Schema</a> &bull;
  <a href="LICENSE">MIT License</a>
</p>

---

## Live Workflow Preview

<p align="center">
  <img src="docs/images/brief2scope_demo.gif?raw=true" alt="brief2scope end-to-end live workflow demo" width="900" />
</p>

## Why brief2scope

Software agencies and solutions engineering teams lose margin during pre-sales scoping when client briefs arrive as unstructured PDFs, DOCX attachments, or email threads.

`brief2scope` turns raw briefs into structured delivery plans with deterministic financial guardrails:

1. **Multi-format brief intake**: Extracts text from `.pdf`, `.docx`, `.txt`, `.md`, and `.eml` files up to `20,000` characters (`5 MB` upload cap), stripping email MIME/HTML markup and rejecting scanned image-only PDFs (`HTTP 422`) with clear recovery guidance.
2. **Role-based WBS decomposition and live editing**: Breaks requirements into editable work packages across `FE`, `BE`, `AI`, `QA`, and `PM` roles, using server or BYOK LLM extraction (`Gemini`, `OpenAI`, `Anthropic`) validated by Zod with an automatic deterministic parser fallback. Operators can add custom deliverables, adjust role hours, and remove rows inline.
3. **Ambiguity and scope-creep detection**: Flags unpriced assumptions such as missing authentication specs, unbounded AI token usage, legacy data migration, unclear SLAs, and undefined third-party APIs. Each flag carries a severity weight (`+3%`, `+6%`, or `+10%`, capped at `+25%`), a client clarification question, and a one-click protective SOW assumption clause.
4. **Gross margin guardrail**: Tracks both Base Margin and Risk-Adjusted Margin against cost and bill rates (`EUR` / `USD`). Any quote falling below the configured minimum margin threshold (`35%` default) locks to `Partner Approval Required` and blocks auto-dispatch until pricing is adjusted or a partner override is confirmed.
5. **Studio weekly and per-role capacity check**: Compares sprint demand against active studio deals and weekly team velocity (`280h/week` default), flagging both overall weekly overloads with earliest start week and individual role bottlenecks (such as overloaded `AI` capacity).
6. **Client clarification email, A4 SOW, and SSRF-safe Outbox kickoff**: Generates ready-to-send client clarification emails, a customizable `100%`-balanced payment milestone schedule, printable A4 SOW documents, CSV/Markdown/Plain-Text exports, and DNS-verified HTTPS webhook dispatches.

## Screenshots

| Command Center | Brief Scoping Workbench |
| :---: | :---: |
| <img src="docs/images/command_center.png?raw=true" alt="Scoping Command Center" width="460" /> | <img src="docs/images/scoping_workbench.png?raw=true" alt="Brief Scoping Workbench" width="460" /> |

| Proposals & Printable A4 SOW | Studio Capacity & Rate Cards | Mobile Responsive (`375px`) |
| :---: | :---: | :---: |
| <img src="docs/images/proposals_sow.png?raw=true" alt="Proposals and Printable A4 SOW" width="320" /> | <img src="docs/images/studio_capacity.png?raw=true" alt="Studio Capacity and Rate Cards" width="320" /> | <img src="docs/images/mobile_responsive.png?raw=true" alt="Mobile Responsive Command Center" width="180" /> |

## Ecosystem Positioning (`0%` Overlap)

Audited across `B:\workgit` to maintain strict boundaries across adjacent tools:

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
- **Testing**: Vitest unit and API route integration suite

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
