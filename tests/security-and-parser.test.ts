import { describe, expect, it } from "vitest";
import { parseBriefDeterministically } from "../src/lib/ai/fallback";
import {
  sanitizeBriefText,
  stripEmailHeadersAndHtml,
  validateWebhookUrl,
} from "../src/lib/utils/security";

describe("security and parser guards", () => {
  it("blocks SSRF private/loopback/metadata and non-HTTPS webhook URLs", () => {
    expect(validateWebhookUrl("http://hooks.example.com/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://localhost:8080/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://127.0.0.1/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://10.0.0.1/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://192.168.1.50/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://169.254.169.254/latest/meta-data").valid).toBe(false);
    expect(validateWebhookUrl("https://metadata.google.internal/computeMetadata").valid).toBe(false);
    expect(validateWebhookUrl("https://user:pass@hooks.slack.com/services/a/b").valid).toBe(false);

    const ok = validateWebhookUrl("https://hooks.slack.com/services/T00/B00/XXX");
    expect(ok.valid).toBe(true);
    expect(ok.normalizedUrl).toBe("https://hooks.slack.com/services/T00/B00/XXX");
  });

  it("sanitizes and caps brief text at 20,000 characters", () => {
    const long = "A".repeat(25_000);
    const res = sanitizeBriefText(long, 20_000);
    expect(res.truncated).toBe(true);
    expect(res.text.length).toBe(20_000);
    expect(res.originalLength).toBe(25_000);
  });

  it("strips HTML tags and keeps key email headers for .eml briefs", () => {
    const eml = [
      "From: alex@client.io",
      "Subject: Scope Request",
      "MIME-Version: 1.0",
      "",
      "<html><body><p>We need a <strong>B2B portal</strong> with Stripe billing.</p></body></html>",
    ].join("\n");
    const cleaned = stripEmailHeadersAndHtml(eml);
    expect(cleaned).toContain("From: alex@client.io");
    expect(cleaned).toContain("Subject: Scope Request");
    expect(cleaned).toContain("We need a B2B portal with Stripe billing.");
    expect(cleaned).not.toContain("<strong>");
  });

  it("deterministically decomposes a brief into role-based WBS packages", () => {
    const parsed = parseBriefDeterministically(
      "Client: Orion Cloud\nProject: Analytics Portal\nNeed SSO login, admin analytics dashboard, Stripe billing webhook, and AI search copilot."
    );
    expect(parsed.clientName).toBe("Orion Cloud");
    expect(parsed.projectTitle).toBe("Analytics Portal");
    expect(parsed.workPackages.length).toBeGreaterThanOrEqual(4);
    expect(parsed.ambiguities.length).toBeGreaterThanOrEqual(2);
  });
});
