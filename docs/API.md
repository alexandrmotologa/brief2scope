# brief2scope API Reference

## `GET /api/health`
Returns service readiness and active persistence/AI mode (`supabase` vs `local`, server AI availability without leaking secrets).

## `POST /api/ai/parse-brief-file`
Multipart form upload (`file`) supporting `.pdf`, `.docx`, `.txt`, `.md`, and `.eml` up to `5 MB`.
- **200**: `{ text, fileName, fileType, charCount, originalLength, truncated }`
- **400**: Missing file, unsupported extension, or binary size > `5 MB`
- **422**: Corrupted document or image-only PDF with no extractable text
- **429**: Per-IP rate limit exceeded (`Retry-After` header included)

## `POST /api/ai/analyze-brief`
Analyzes raw brief text (`10` to `20,000` chars) against the active rate card, currency, and studio policy.
- Optional headers for BYOK: `x-ai-provider` (`gemini` | `openai` | `anthropic` | `deterministic`), `x-api-key`.
- **200**: `{ source: "llm" | "deterministic", provider, clientName, projectTitle, summary, workPackages, ambiguities, clarificationEmail, estimation, milestones }`
- **400**: Zod validation error
- **429**: Per-IP rate limit exceeded

## `GET /api/workspace?workspaceId=...`
Loads workspace state (policy, rate cards, proposals, deals, audit log, outbox) from Supabase or returns `{ mode: "local", workspace: null }` when unconfigured.

## `PUT /api/workspace`
Persists workspace state changes and deletions to Supabase with Zod schema validation.

## `POST /api/webhooks/dispatch`
Dispatches a kickoff or client-clarification Outbox event to a target HTTPS webhook URL after passing synchronous and DNS-resolving anti-SSRF validation.
- **400**: Invalid URL, non-HTTPS scheme, or hostname/IP resolving to private, loopback, or metadata ranges
- **429**: Per-IP rate limit exceeded
- **502**: Network or TLS error reaching external destination
