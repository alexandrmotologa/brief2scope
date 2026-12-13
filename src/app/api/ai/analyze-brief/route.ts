import { NextRequest, NextResponse } from "next/server";
import { analyzeBriefWithFallback } from "@/lib/ai/client";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { resolveAIConfig } from "@/lib/ai/request-config";
import { DEFAULT_POLICY, DEFAULT_RATE_CARDS } from "@/lib/data/seed";
import { calculateEstimation } from "@/lib/domain/estimator";
import { buildMilestones } from "@/lib/domain/milestones";
import { BriefAnalyzeRequestSchema } from "@/lib/domain/types";
import { extractClientIp } from "@/lib/utils/security";

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req.headers);
  const rate = checkRateLimit(`analyze:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for brief analysis. Please wait before retrying." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsedReq = BriefAnalyzeRequestSchema.safeParse(body);
  if (!parsedReq.success) {
    return NextResponse.json(
      {
        error: parsedReq.error.issues[0]?.message || "Invalid brief payload.",
        issues: parsedReq.error.issues,
      },
      { status: 400 }
    );
  }

  const input = parsedReq.data;
  const aiConfig = resolveAIConfig(req.headers);

  const analyzed = await analyzeBriefWithFallback({
    briefText: input.briefText,
    config: aiConfig,
    clientName: input.clientName,
    projectTitle: input.projectTitle,
  });

  const rateCards = input.rateCards ?? DEFAULT_RATE_CARDS;
  const policy = input.policy ?? DEFAULT_POLICY;

  const estimation = calculateEstimation({
    workPackages: analyzed.workPackages,
    ambiguities: analyzed.ambiguities,
    rateCards,
    policy,
    currency: input.currency,
    discountPercent: input.discountPercent,
    includeBufferInPrice: input.includeBufferInPrice,
  });

  const milestones = buildMilestones(estimation.quotedRevenue);

  return NextResponse.json({
    ...analyzed,
    estimation,
    milestones,
  });
}
