import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as analyzeBriefPost } from "../src/app/api/ai/analyze-brief/route";
import { POST as parseBriefFilePost } from "../src/app/api/ai/parse-brief-file/route";
import { GET as healthGet } from "../src/app/api/health/route";
import { POST as webhookDispatchPost } from "../src/app/api/webhooks/dispatch/route";

describe("API route handlers", () => {
  it("GET /api/health returns service status", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("brief2scope");
  });

  it("POST /api/ai/analyze-brief validates input and runs deterministic scope analysis", async () => {
    const badReq = new NextRequest("http://localhost/api/ai/analyze-brief", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ briefText: "too short" }),
    });
    const badRes = await analyzeBriefPost(badReq);
    expect(badRes.status).toBe(400);

    const okReq = new NextRequest("http://localhost/api/ai/analyze-brief", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-ai-provider": "deterministic",
      },
      body: JSON.stringify({
        briefText:
          "Client: Delta Corp\nProject: Compliance Portal\nNeed RBAC login, analytics dashboard, Stripe webhooks, and AI RAG pipeline.",
        currency: "EUR",
        discountPercent: 0,
      }),
    });
    const okRes = await analyzeBriefPost(okReq);
    expect(okRes.status).toBe(200);
    const data = (await okRes.json()) as {
      source: string;
      clientName: string;
      workPackages: unknown[];
      estimation: { effectiveMarginPercent: number };
    };
    expect(data.source).toBe("deterministic");
    expect(data.clientName).toBe("Delta Corp");
    expect(data.workPackages.length).toBeGreaterThanOrEqual(4);
    expect(data.estimation.effectiveMarginPercent).toBeGreaterThanOrEqual(35);
  });

  it("POST /api/ai/parse-brief-file parses TXT uploads and rejects unsupported extensions", async () => {
    const txtForm = new FormData();
    txtForm.append(
      "file",
      new File(
        ["Client: Nova Labs\nProject: Partner Portal with SSO login and Stripe billing."],
        "brief.txt",
        { type: "text/plain" }
      )
    );
    const okReq = new NextRequest("http://localhost/api/ai/parse-brief-file", {
      method: "POST",
      body: txtForm,
    });
    const okRes = await parseBriefFilePost(okReq);
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { fileType: string; charCount: number };
    expect(okBody.fileType).toBe("txt");
    expect(okBody.charCount).toBeGreaterThan(20);

    const exeForm = new FormData();
    exeForm.append(
      "file",
      new File(["binary payload"], "malware.exe", {
        type: "application/octet-stream",
      })
    );
    const badReq = new NextRequest("http://localhost/api/ai/parse-brief-file", {
      method: "POST",
      body: exeForm,
    });
    const badRes = await parseBriefFilePost(badReq);
    expect(badRes.status).toBe(400);
  });

  it("POST /api/webhooks/dispatch blocks loopback and private DNS resolutions", async () => {
    const req = new NextRequest("http://localhost/api/webhooks/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        webhookUrl: "https://localhost/hook",
        channel: "WEBHOOK",
        eventType: "TEST",
        payload: { test: true },
      }),
    });
    const res = await webhookDispatchPost(req);
    expect(res.status).toBe(400);

    const nipReq = new NextRequest("http://localhost/api/webhooks/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        webhookUrl: "https://127.0.0.1.nip.io/hook",
        channel: "WEBHOOK",
        eventType: "TEST",
        payload: { test: true },
      }),
    });
    const nipRes = await webhookDispatchPost(nipReq);
    expect(nipRes.status).toBe(400);
  });
});
