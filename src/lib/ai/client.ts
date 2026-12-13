import { z } from "zod";
import {
  buildClarificationEmailDraft,
  detectAmbiguities,
} from "@/lib/domain/risk-detector";
import {
  AMBIGUITY_CODES,
  AMBIGUITY_SEVERITIES,
  SEVERITY_WEIGHTS,
  type AmbiguityFlag,
  type WorkPackageItem,
} from "@/lib/domain/types";
import { parseBriefDeterministically, type ParsedBriefResult } from "./fallback";
import type { AIProviderName, ResolvedAIConfig } from "./request-config";

const LLMWorkPackageSchema = z.object({
  title: z.string().min(2).max(140),
  module: z.string().min(1).max(80),
  description: z.string().min(2).max(450),
  hours: z.object({
    FE: z.number().min(0).max(400),
    BE: z.number().min(0).max(400),
    AI: z.number().min(0).max(400),
    QA: z.number().min(0).max(400),
    PM: z.number().min(0).max(400),
  }),
  rationale: z.string().max(260).optional().default(""),
});

const LLMAmbiguitySchema = z.object({
  code: z.enum(AMBIGUITY_CODES),
  title: z.string().min(2).max(140),
  severity: z.enum(AMBIGUITY_SEVERITIES),
  evidenceQuote: z.string().min(1).max(350),
  riskExplanation: z.string().min(2).max(350),
  clarificationQuestion: z.string().min(2).max(350),
  suggestedClause: z.string().min(5).max(450),
});

const LLMScopePayloadSchema = z.object({
  clientName: z.string().min(1).max(120),
  projectTitle: z.string().min(1).max(150),
  summary: z.string().min(5).max(600),
  workPackages: z.array(LLMWorkPackageSchema).min(1).max(12),
  ambiguities: z.array(LLMAmbiguitySchema).max(10).default([]),
});

export interface AnalyzedBriefOutput extends ParsedBriefResult {
  source: "llm" | "deterministic";
  provider: AIProviderName;
  fallbackReason?: string;
}

function buildSystemPrompt(): string {
  return [
    "You are a senior Solutions Engineering Lead and Software Agency Scoping Architect.",
    "Analyze the client project brief and return strictly valid JSON (no markdown fences) matching:",
    "{",
    '  "clientName": string,',
    '  "projectTitle": string,',
    '  "summary": string,',
    '  "workPackages": [{ "title": string, "module": string, "description": string, "hours": { "FE": number, "BE": number, "AI": number, "QA": number, "PM": number }, "rationale": string }],',
    '  "ambiguities": [{ "code": "missing_auth_spec"|"unbounded_ai_usage"|"legacy_data_migration"|"unclear_sla"|"undefined_third_party_api"|"missing_acceptance_criteria"|"multi_tenant_isolation_gap"|"mobile_responsive_scope_gap", "title": string, "severity": "low"|"medium"|"high", "evidenceQuote": string, "riskExplanation": string, "clarificationQuestion": string, "suggestedClause": string }]',
    "}",
    "Rules:",
    "- Hours must be realistic agency effort estimates (integers >= 0, total hours > 0).",
    "- Only report ambiguities genuinely supported by the brief text, quoting verbatim phrases.",
    "- Keep all output prose concise, factual, and in English.",
  ].join("\n");
}

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

async function callProviderJson(
  config: ResolvedAIConfig,
  briefText: string
): Promise<unknown> {
  if (!config.apiKey || config.provider === "deterministic") {
    throw new Error("No LLM key configured.");
  }

  const systemPrompt = buildSystemPrompt();
  const userPrompt = `Client Brief:\n\n${briefText}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 16_000);

  try {
    if (config.provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(config.apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      });
      if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Empty Gemini response");
      return extractJsonObject(text);
    }

    if (config.provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`OpenAI HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) throw new Error("Empty OpenAI response");
      return extractJsonObject(text);
    }

    if (config.provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-latest",
          max_tokens: 2400,
          temperature: 0.2,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
        }),
      });
      if (!res.ok) {
        throw new Error(`Anthropic HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        content?: Array<{ text?: string }>;
      };
      const text = data.content?.[0]?.text;
      if (!text) throw new Error("Empty Anthropic response");
      return extractJsonObject(text);
    }

    throw new Error("Unsupported provider");
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzeBriefWithFallback(params: {
  briefText: string;
  config: ResolvedAIConfig;
  clientName?: string;
  projectTitle?: string;
}): Promise<AnalyzedBriefOutput> {
  if (params.config.provider === "deterministic" || !params.config.apiKey) {
    const det = parseBriefDeterministically(params.briefText, {
      clientName: params.clientName,
      projectTitle: params.projectTitle,
    });
    return {
      ...det,
      source: "deterministic",
      provider: "deterministic",
    };
  }

  try {
    const rawJson = await callProviderJson(params.config, params.briefText);
    const parsed = LLMScopePayloadSchema.parse(rawJson);

    const workPackages: WorkPackageItem[] = parsed.workPackages.map((wp, idx) => ({
      id: `wp_llm_${idx + 1}`,
      title: wp.title,
      module: wp.module,
      description: wp.description,
      hours: {
        FE: Math.round(wp.hours.FE),
        BE: Math.round(wp.hours.BE),
        AI: Math.round(wp.hours.AI),
        QA: Math.round(wp.hours.QA),
        PM: Math.round(wp.hours.PM),
      },
      rationale: wp.rationale,
    }));

    const totalHours = workPackages.reduce(
      (sum, wp) =>
        sum + wp.hours.FE + wp.hours.BE + wp.hours.AI + wp.hours.QA + wp.hours.PM,
      0
    );
    if (totalHours <= 0) {
      throw new Error("LLM returned zero total hours.");
    }

    // Merge LLM ambiguities with deterministic guard rules by code so critical traps are never missed
    const deterministicFlags = detectAmbiguities(params.briefText);
    const byCode = new Map<string, AmbiguityFlag>();

    for (const item of parsed.ambiguities) {
      byCode.set(item.code, {
        id: `amb_${item.code}`,
        code: item.code,
        title: item.title,
        severity: item.severity,
        weight: SEVERITY_WEIGHTS[item.severity],
        evidenceQuote: item.evidenceQuote,
        riskExplanation: item.riskExplanation,
        clarificationQuestion: item.clarificationQuestion,
        suggestedClause: item.suggestedClause,
      });
    }

    for (const detFlag of deterministicFlags) {
      if (!byCode.has(detFlag.code)) {
        byCode.set(detFlag.code, detFlag);
      }
    }

    const ambiguities = Array.from(byCode.values());
    const clientName = params.clientName?.trim() || parsed.clientName;
    const projectTitle = params.projectTitle?.trim() || parsed.projectTitle;

    return {
      clientName,
      projectTitle,
      summary: parsed.summary,
      workPackages,
      ambiguities,
      clarificationEmail: buildClarificationEmailDraft({
        clientName,
        projectTitle,
        ambiguities,
      }),
      source: "llm",
      provider: params.config.provider,
    };
  } catch (err) {
    const det = parseBriefDeterministically(params.briefText, {
      clientName: params.clientName,
      projectTitle: params.projectTitle,
    });
    return {
      ...det,
      source: "deterministic",
      provider: "deterministic",
      fallbackReason:
        err instanceof Error ? err.message : "LLM extraction fell back cleanly.",
    };
  }
}
