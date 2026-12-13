import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import {
  extractClientIp,
  validateWebhookUrlWithDns,
} from "@/lib/utils/security";

const WebhookDispatchSchema = z.object({
  webhookUrl: z.string().trim().min(1).max(1024),
  channel: z.enum(["SLACK", "EMAIL", "WEBHOOK"]).default("WEBHOOK"),
  eventType: z.string().trim().min(2).max(80),
  payload: z.record(z.unknown()),
});

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req.headers);
  const rate = checkRateLimit(`webhook:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Webhook dispatch rate limit exceeded." },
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
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = WebhookDispatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid webhook payload." },
      { status: 400 }
    );
  }

  const urlCheck = await validateWebhookUrlWithDns(parsed.data.webhookUrl);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    return NextResponse.json(
      { error: urlCheck.reason || "Blocked webhook URL." },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const res = await fetch(urlCheck.normalizedUrl, {
      method: "POST",
      signal: controller.signal,
      redirect: "manual",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "brief2scope-outbox/1.0",
      },
      body: JSON.stringify({
        source: "brief2scope",
        channel: parsed.data.channel,
        eventType: parsed.data.eventType,
        sentAt: new Date().toISOString(),
        data: parsed.data.payload,
      }),
    });

    return NextResponse.json({
      delivered: res.ok,
      statusCode: res.status,
      targetHost: new URL(urlCheck.normalizedUrl).host,
    });
  } catch (err) {
    return NextResponse.json(
      {
        delivered: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to reach webhook destination.",
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
