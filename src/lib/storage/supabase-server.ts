import { evaluateStudioCapacity } from "@/lib/domain/milestones";
import type { WorkspaceState } from "@/lib/domain/types";

function getSupabaseEnv(): {
  url: string;
  apiKey: string;
  serverSecret: string;
} | null {
  const url = process.env.SUPABASE_URL?.trim();
  const apiKey = process.env.SUPABASE_API_KEY?.trim();
  const serverSecret = process.env.BRIEF2SCOPE_SERVER_DB_SECRET?.trim();
  if (!url || !apiKey || !serverSecret) {
    return null;
  }
  return { url: url.replace(/\/+$/, ""), apiKey, serverSecret };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

function buildHeaders(env: { apiKey: string; serverSecret: string }): HeadersInit {
  return {
    "Content-Type": "application/json",
    apikey: env.apiKey,
    Authorization: `Bearer ${env.apiKey}`,
    "x-brief2scope-server-secret": env.serverSecret,
    Prefer: "resolution=merge-duplicates,return=representation",
  };
}

export async function loadWorkspaceFromSupabase(
  workspaceId: string
): Promise<WorkspaceState | null> {
  const env = getSupabaseEnv();
  if (!env) return null;

  const headers = buildHeaders(env);
  const wsRes = await fetch(
    `${env.url}/rest/v1/brief2scope_workspaces?id=eq.${encodeURIComponent(workspaceId)}&limit=1`,
    { headers, cache: "no-store" }
  );
  if (!wsRes.ok) return null;
  const wsRows = (await wsRes.json()) as Array<{
    id: string;
    version: number;
    currency: "EUR" | "USD";
    active_proposal_id?: string | null;
    policy: WorkspaceState["policy"];
    rate_cards: WorkspaceState["rateCards"];
    metrics: WorkspaceState["metrics"];
  }>;
  const ws = wsRows[0];
  if (!ws) return null;

  const [propsRes, dealsRes, auditRes, outboxRes] = await Promise.all([
    fetch(
      `${env.url}/rest/v1/brief2scope_proposals?workspace_id=eq.${encodeURIComponent(workspaceId)}&order=created_at.desc`,
      { headers, cache: "no-store" }
    ),
    fetch(
      `${env.url}/rest/v1/brief2scope_deals?workspace_id=eq.${encodeURIComponent(workspaceId)}`,
      { headers, cache: "no-store" }
    ),
    fetch(
      `${env.url}/rest/v1/brief2scope_audit_log?workspace_id=eq.${encodeURIComponent(workspaceId)}&order=created_at.desc&limit=50`,
      { headers, cache: "no-store" }
    ),
    fetch(
      `${env.url}/rest/v1/brief2scope_outbox?workspace_id=eq.${encodeURIComponent(workspaceId)}&order=created_at.desc&limit=50`,
      { headers, cache: "no-store" }
    ),
  ]);

  const proposalsRaw = propsRes.ok
    ? ((await propsRes.json()) as Array<Record<string, unknown>>)
    : [];
  const dealsRaw = dealsRes.ok
    ? ((await dealsRes.json()) as Array<Record<string, unknown>>)
    : [];
  const auditRaw = auditRes.ok
    ? ((await auditRes.json()) as Array<Record<string, unknown>>)
    : [];
  const outboxRaw = outboxRes.ok
    ? ((await outboxRes.json()) as Array<Record<string, unknown>>)
    : [];

  const deals = dealsRaw.map((d) => ({
    id: String(d.id),
    clientName: String(d.client_name),
    projectName: String(d.project_name),
    weeklyHours: Number(d.weekly_hours),
    startWeek: Number(d.start_week),
    endWeek: Number(d.end_week),
    status: String(d.status) as WorkspaceState["deals"][number]["status"],
  }));

  const proposals = proposalsRaw.map((row) => {
    const totals = row.totals as WorkspaceState["proposals"][number]["totals"];
    const sprintWeeks = Math.max(1, Number(row.sprint_weeks ?? 6));
    const source =
      row.analysis_source === "llm" ? ("llm" as const) : ("deterministic" as const);
    const provider = String(row.analysis_provider ?? "deterministic");
    return {
      id: String(row.id),
      clientName: String(row.client_name),
      projectTitle: String(row.project_title),
      summary: String(row.summary ?? ""),
      briefText: String(row.brief_text),
      currency: (row.currency === "USD" ? "USD" : "EUR") as "EUR" | "USD",
      discountPercent: Number(row.discount_percent ?? 0),
      includeBufferInPrice: Boolean(row.include_buffer_in_price ?? true),
      sprintWeeks,
      workPackages:
        row.work_packages as WorkspaceState["proposals"][number]["workPackages"],
      ambiguities:
        row.ambiguities as WorkspaceState["proposals"][number]["ambiguities"],
      assumptions:
        row.assumptions as WorkspaceState["proposals"][number]["assumptions"],
      milestones:
        row.milestones as WorkspaceState["proposals"][number]["milestones"],
      clarificationEmail: String(row.clarification_email ?? ""),
      totals,
      capacityCheck: evaluateStudioCapacity({
        bufferedHours: totals.bufferedHours,
        sprintWeeks,
        rateCards: ws.rate_cards,
        deals,
        roleBreakdown: totals.roleBreakdown,
        contingencyRate: totals.contingencyRate,
      }),
      status: String(row.status) as WorkspaceState["proposals"][number]["status"],
      analysisSource: source,
      analysisProvider: provider,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  });

  const activeId =
    ws.active_proposal_id && proposals.some((p) => p.id === ws.active_proposal_id)
      ? ws.active_proposal_id
      : (proposals[0]?.id ?? null);

  return {
    workspaceId: ws.id,
    version: ws.version,
    currency: ws.currency,
    policy: ws.policy,
    rateCards: ws.rate_cards,
    proposals,
    activeProposalId: activeId,
    deals,
    auditLog: auditRaw.map((a) => ({
      id: String(a.id),
      actor: String(a.actor),
      action: String(a.action),
      targetId: String(a.target_id ?? ""),
      summary: String(a.summary),
      createdAt: String(a.created_at),
    })),
    outbox: outboxRaw.map((o) => ({
      id: String(o.id),
      channel: String(o.channel) as WorkspaceState["outbox"][number]["channel"],
      recipient: String(o.recipient),
      payload: (o.payload ?? {}) as Record<string, unknown>,
      status: String(o.status) as WorkspaceState["outbox"][number]["status"],
      createdAt: String(o.created_at),
    })),
    metrics: ws.metrics,
  };
}

export async function saveWorkspaceToSupabase(
  state: WorkspaceState
): Promise<boolean> {
  const env = getSupabaseEnv();
  if (!env) return false;

  const headers = buildHeaders(env);
  const wsRes = await fetch(`${env.url}/rest/v1/brief2scope_workspaces`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: state.workspaceId,
      version: state.version,
      currency: state.currency,
      active_proposal_id: state.activeProposalId,
      policy: state.policy,
      rate_cards: state.rateCards,
      metrics: state.metrics,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!wsRes.ok) return false;

  if (state.proposals.length === 0) {
    await fetch(
      `${env.url}/rest/v1/brief2scope_proposals?workspace_id=eq.${encodeURIComponent(state.workspaceId)}`,
      { method: "DELETE", headers }
    );
  } else {
    const keepIds = state.proposals.map((p) => p.id).join(",");
    await fetch(
      `${env.url}/rest/v1/brief2scope_proposals?workspace_id=eq.${encodeURIComponent(state.workspaceId)}&id=not.in.(${encodeURIComponent(keepIds)})`,
      { method: "DELETE", headers }
    );
    await fetch(`${env.url}/rest/v1/brief2scope_proposals`, {
      method: "POST",
      headers,
      body: JSON.stringify(
        state.proposals.map((p) => ({
          id: p.id,
          workspace_id: state.workspaceId,
          client_name: p.clientName,
          project_title: p.projectTitle,
          summary: p.summary,
          brief_text: p.briefText,
          currency: p.currency,
          discount_percent: p.discountPercent,
          include_buffer_in_price: p.includeBufferInPrice,
          sprint_weeks: p.sprintWeeks,
          work_packages: p.workPackages,
          ambiguities: p.ambiguities,
          assumptions: p.assumptions,
          milestones: p.milestones,
          clarification_email: p.clarificationEmail,
          totals: p.totals,
          status: p.status,
          analysis_source: p.analysisSource,
          analysis_provider: p.analysisProvider,
          created_at: p.createdAt,
          updated_at: p.updatedAt,
        }))
      ),
    });
  }

  await fetch(
    `${env.url}/rest/v1/brief2scope_deals?workspace_id=eq.${encodeURIComponent(state.workspaceId)}`,
    { method: "DELETE", headers }
  );
  if (state.deals.length > 0) {
    await fetch(`${env.url}/rest/v1/brief2scope_deals`, {
      method: "POST",
      headers,
      body: JSON.stringify(
        state.deals.map((d) => ({
          id: d.id,
          workspace_id: state.workspaceId,
          client_name: d.clientName,
          project_name: d.projectName,
          weekly_hours: d.weeklyHours,
          start_week: d.startWeek,
          end_week: d.endWeek,
          status: d.status,
          updated_at: new Date().toISOString(),
        }))
      ),
    });
  }

  if (state.auditLog.length > 0) {
    await fetch(`${env.url}/rest/v1/brief2scope_audit_log`, {
      method: "POST",
      headers,
      body: JSON.stringify(
        state.auditLog.slice(0, 30).map((a) => ({
          id: a.id,
          workspace_id: state.workspaceId,
          actor: a.actor,
          action: a.action,
          target_id: a.targetId,
          summary: a.summary,
          created_at: a.createdAt,
        }))
      ),
    });
  }

  if (state.outbox.length > 0) {
    await fetch(`${env.url}/rest/v1/brief2scope_outbox`, {
      method: "POST",
      headers,
      body: JSON.stringify(
        state.outbox.slice(0, 30).map((o) => ({
          id: o.id,
          workspace_id: state.workspaceId,
          channel: o.channel,
          recipient: o.recipient,
          payload: o.payload,
          status: o.status,
          created_at: o.createdAt,
        }))
      ),
    });
  }

  return true;
}
