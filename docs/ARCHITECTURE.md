# brief2scope Architecture

## Overview

`brief2scope` is structured as four decoupled layers:

1. **Intake & Parsing (`src/app/api/ai/parse-brief-file/route.ts`)**:
   - Accepts `.pdf`, `.docx`, `.txt`, `.md`, and `.eml` uploads up to `5 MB`.
   - Extracts clean text via `unpdf` (PDF) and `mammoth` (DOCX), strips email MIME headers/HTML for `.eml`, normalizes whitespace, and enforces a `20,000`-character limit.
   - Returns HTTP `422` when a PDF contains zero selectable text (for example, scanned images).

2. **Dual Extraction (`src/lib/ai/`, `src/app/api/ai/analyze-brief/route.ts`)**:
   - Attempts structured JSON extraction through the configured LLM provider (`Gemini`, `OpenAI`, or `Anthropic` via server env or request-scoped BYOK header) with a strict Zod output schema.
   - Falls back deterministically to `src/lib/ai/fallback.ts` whenever keys are absent, providers fail, rate limits trigger, or schema validation rejects malformed output.

3. **Deterministic Financial, Risk & Capacity Engine (`src/lib/domain/`)**:
   - `estimator.ts`: Computes base role hours (`FE`, `BE`, `AI`, `QA`, `PM`), base revenue, ambiguity contingency multiplier (capped at `25%`), base and risk-adjusted gross margin percentages, and partner approval lock (`< 35%` default).
   - `risk-detector.ts`: Evaluates client text across 8 scope-creep patterns, extracts verbatim quotes, generates client clarification questions, and provides one-click SOW protective clauses.
   - `milestones.ts`: Validates `100%` milestone percentage totals, distributes rounding remainders onto the final milestone, and calculates studio weekly capacity fit and earliest start week.

4. **Workspace Persistence & Outbox (`src/lib/storage/`, `src/app/api/workspace/route.ts`, `src/app/api/webhooks/dispatch/route.ts`)**:
   - Stores workspace policies, rate cards, proposals, active studio deals, audit entries, and Outbox messages in Supabase Postgres (`brief2scope_*` tables gated by `brief2scope_internal.verify_server_secret()`).
   - Falls back transparently to browser `localStorage` when Supabase credentials are not configured.
   - Validates outbound webhook URLs against anti-SSRF rules (HTTPS required, private CIDRs, loopback, and metadata hostnames blocked).
