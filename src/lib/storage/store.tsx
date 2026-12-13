"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { createInitialWorkspaceState } from "@/lib/data/seed";
import { calculateEstimation } from "@/lib/domain/estimator";
import {
  buildMilestones,
  evaluateStudioCapacity,
} from "@/lib/domain/milestones";
import { buildClarificationEmailDraft } from "@/lib/domain/risk-detector";
import type {
  AmbiguityFlag,
  AuditEntry,
  CurrencyCode,
  OutboxEvent,
  ProposalRecord,
  RoleRate,
  StudioDeal,
  StudioPolicy,
  WorkPackageItem,
  WorkspaceState,
} from "@/lib/domain/types";
import {
  DEFAULT_BYOK_CONFIG,
  loadLocalByokConfig,
  loadLocalWorkspace,
  resetLocalWorkspace,
  saveLocalByokConfig,
  saveLocalWorkspace,
  type ByokConfig,
} from "./local-store";

interface AnalyzeBriefInput {
  briefText: string;
  clientName?: string;
  projectTitle?: string;
  currency: CurrencyCode;
  discountPercent: number;
  includeBufferInPrice: boolean;
  sprintWeeks: number;
}

interface WorkspaceContextValue {
  state: WorkspaceState;
  hydrated: boolean;
  byok: ByokConfig;
  activeProposal: ProposalRecord | null;
  setActiveProposalId: (id: string) => void;
  setByok: (next: ByokConfig) => void;
  analyzeAndCreateProposal: (input: AnalyzeBriefInput) => Promise<ProposalRecord>;
  updateProposalConfig: (
    proposalId: string,
    patch: {
      currency?: CurrencyCode;
      discountPercent?: number;
      includeBufferInPrice?: boolean;
      sprintWeeks?: number;
      workPackages?: WorkPackageItem[];
      clarificationEmail?: string;
      clientName?: string;
      projectTitle?: string;
    }
  ) => void;
  insertAssumptionClause: (proposalId: string, flag: AmbiguityFlag) => boolean;
  removeAssumptionClause: (proposalId: string, assumptionId: string) => void;
  addWorkPackage: (
    proposalId: string,
    pkg: Omit<WorkPackageItem, "id">
  ) => void;
  removeWorkPackage: (proposalId: string, packageId: string) => void;
  deleteProposal: (proposalId: string) => void;
  updateMilestoneTemplates: (
    proposalId: string,
    templates: Array<{
      id: string;
      label: string;
      percentage: number;
      dueTrigger: string;
    }>
  ) => void;
  requestClientClarifications: (
    proposalId: string,
    recipientEmail: string
  ) => void;
  approveAndLaunchKickoff: (
    proposalId: string,
    options?: { partnerOverride?: boolean; webhookUrl?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  updateRateCards: (rateCards: RoleRate[]) => void;
  updatePolicy: (policy: StudioPolicy) => void;
  addDeal: (deal: Omit<StudioDeal, "id">) => void;
  updateDeal: (deal: StudioDeal) => void;
  removeDeal: (dealId: string) => void;
  resetWorkspace: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function recalculateProposal(
  proposal: ProposalRecord,
  rateCards: RoleRate[],
  policy: StudioPolicy,
  deals: StudioDeal[]
): ProposalRecord {
  const totals = calculateEstimation({
    workPackages: proposal.workPackages,
    ambiguities: proposal.ambiguities,
    rateCards,
    policy,
    currency: proposal.currency,
    discountPercent: proposal.discountPercent,
    includeBufferInPrice: proposal.includeBufferInPrice,
  });

  const milestones = buildMilestones(
    totals.quotedRevenue,
    proposal.milestones.map((m) => ({
      id: m.id,
      label: m.label,
      percentage: m.percentage,
      dueTrigger: m.dueTrigger,
    }))
  );

  const capacityCheck = evaluateStudioCapacity({
    bufferedHours: totals.bufferedHours,
    sprintWeeks: proposal.sprintWeeks,
    rateCards,
    deals,
    roleBreakdown: totals.roleBreakdown,
    contingencyRate: totals.contingencyRate,
  });

  let nextStatus = proposal.status;
  if (
    totals.marginVerdict === "NEEDS_PARTNER_APPROVAL" &&
    proposal.status !== "KICKOFF_LAUNCHED"
  ) {
    nextStatus = "NEEDS_PARTNER_APPROVAL";
  } else if (
    totals.marginVerdict === "HEALTHY" &&
    proposal.status === "NEEDS_PARTNER_APPROVAL"
  ) {
    nextStatus = "DRAFT";
  }

  return {
    ...proposal,
    totals,
    milestones,
    capacityCheck,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WorkspaceState>(() =>
    createInitialWorkspaceState("b2s_ssr")
  );
  const [byok, setByokState] = useState<ByokConfig>(DEFAULT_BYOK_CONFIG);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      const localState = loadLocalWorkspace();
      const localByok = loadLocalByokConfig();
      await Promise.resolve();
      if (!active) return;
      setState(localState);
      setByokState(localByok);
      setHydrated(true);

      try {
        const res = await fetch(
          `/api/workspace?workspaceId=${encodeURIComponent(localState.workspaceId)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.mode === "supabase" && data.workspace) {
          setState(data.workspace);
          saveLocalWorkspace(data.workspace);
        }
      } catch {
        // Offline or local mode continues seamlessly
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const commitState = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState) => {
      setState((prev) => {
        const next = updater(prev);
        const versioned = { ...next, version: prev.version + 1 };
        saveLocalWorkspace(versioned);
        fetch("/api/workspace", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(versioned),
        }).catch(() => {
          // Local storage remains authoritative in local mode
        });
        return versioned;
      });
    },
    []
  );

  const setByok = useCallback((next: ByokConfig) => {
    setByokState(next);
    saveLocalByokConfig(next);
  }, []);

  const setActiveProposalId = useCallback(
    (id: string) => {
      commitState((prev) => ({ ...prev, activeProposalId: id }));
    },
    [commitState]
  );

  const analyzeAndCreateProposal = useCallback(
    async (input: AnalyzeBriefInput): Promise<ProposalRecord> => {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (byok.provider !== "auto") {
        headers["x-ai-provider"] = byok.provider;
      }
      if (byok.apiKey.trim()) {
        headers["x-api-key"] = byok.apiKey.trim();
      }

      const res = await fetch("/api/ai/analyze-brief", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...input,
          rateCards: state.rateCards,
          policy: state.policy,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to analyze project brief.");
      }

      const now = new Date().toISOString();
      const capacityCheck = evaluateStudioCapacity({
        bufferedHours: data.estimation.bufferedHours,
        sprintWeeks: input.sprintWeeks,
        rateCards: state.rateCards,
        deals: state.deals,
        roleBreakdown: data.estimation.roleBreakdown,
        contingencyRate: data.estimation.contingencyRate,
      });

      const initialStatus: ProposalRecord["status"] =
        data.estimation.marginVerdict === "NEEDS_PARTNER_APPROVAL"
          ? "NEEDS_PARTNER_APPROVAL"
          : "DRAFT";

      const newProposal: ProposalRecord = {
        id: makeId("prop"),
        clientName: data.clientName,
        projectTitle: data.projectTitle,
        summary: data.summary,
        briefText: input.briefText,
        currency: input.currency,
        discountPercent: input.discountPercent,
        includeBufferInPrice: input.includeBufferInPrice,
        sprintWeeks: input.sprintWeeks,
        workPackages: data.workPackages,
        ambiguities: data.ambiguities,
        assumptions: [],
        milestones: data.milestones,
        clarificationEmail: data.clarificationEmail,
        totals: data.estimation,
        capacityCheck,
        status: initialStatus,
        analysisSource: data.source,
        analysisProvider: data.provider,
        createdAt: now,
        updatedAt: now,
      };

      const auditEntry: AuditEntry = {
        id: makeId("aud"),
        actor: "Solutions Lead",
        action:
          initialStatus === "NEEDS_PARTNER_APPROVAL"
            ? "PARTNER_LOCK_TRIGGERED"
            : "SCOPE_ANALYZED",
        targetId: newProposal.id,
        summary: `Scoped ${newProposal.projectTitle} via ${data.provider}: ${newProposal.totals.bufferedHours}h buffered, ${newProposal.totals.effectiveMarginPercent}% margin, ${newProposal.ambiguities.length} risk flags.`,
        createdAt: now,
      };

      commitState((prev) => ({
        ...prev,
        currency: input.currency,
        proposals: [newProposal, ...prev.proposals],
        activeProposalId: newProposal.id,
        auditLog: [auditEntry, ...prev.auditLog].slice(0, 50),
        metrics: {
          ...prev.metrics,
          hoursSavedTotal:
            Math.round(
              (prev.metrics.hoursSavedTotal + prev.metrics.manualHoursPerBrief - 0.3) *
                10
            ) / 10,
        },
      }));

      return newProposal;
    },
    [byok, commitState, state.deals, state.policy, state.rateCards]
  );

  const updateProposalConfig = useCallback(
    (
      proposalId: string,
      patch: {
        currency?: CurrencyCode;
        discountPercent?: number;
        includeBufferInPrice?: boolean;
        sprintWeeks?: number;
        workPackages?: WorkPackageItem[];
        clarificationEmail?: string;
        clientName?: string;
        projectTitle?: string;
      }
    ) => {
      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) => {
          if (p.id !== proposalId) return p;
          const updated: ProposalRecord = {
            ...p,
            ...patch,
          };
          if (patch.clientName !== undefined || patch.projectTitle !== undefined) {
            if (patch.clarificationEmail === undefined) {
              updated.clarificationEmail = buildClarificationEmailDraft({
                clientName: updated.clientName,
                projectTitle: updated.projectTitle,
                ambiguities: updated.ambiguities,
              });
            }
          }
          return recalculateProposal(
            updated,
            prev.rateCards,
            prev.policy,
            prev.deals
          );
        }),
      }));
    },
    [commitState]
  );

  const insertAssumptionClause = useCallback(
    (proposalId: string, flag: AmbiguityFlag): boolean => {
      let inserted = false;
      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) => {
          if (p.id !== proposalId) return p;
          const exists = p.assumptions.some(
            (a) => a.sourceFlagId === flag.id || a.clause === flag.suggestedClause
          );
          if (exists) return p;
          inserted = true;
          return {
            ...p,
            assumptions: [
              ...p.assumptions,
              {
                id: makeId("asm"),
                sourceFlagId: flag.id,
                sourceCode: flag.code,
                clause: flag.suggestedClause,
              },
            ],
            updatedAt: new Date().toISOString(),
          };
        }),
        auditLog: inserted
          ? [
              {
                id: makeId("aud"),
                actor: "Solutions Lead",
                action: "CLAUSE_INSERTED",
                targetId: proposalId,
                summary: `Inserted protective SOW assumption for ${flag.title}.`,
                createdAt: new Date().toISOString(),
              },
              ...prev.auditLog,
            ].slice(0, 50)
          : prev.auditLog,
      }));
      return inserted;
    },
    [commitState]
  );

  const removeAssumptionClause = useCallback(
    (proposalId: string, assumptionId: string) => {
      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) => {
          if (p.id !== proposalId) return p;
          return {
            ...p,
            assumptions: p.assumptions.filter((a) => a.id !== assumptionId),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [commitState]
  );

  const updateMilestoneTemplates = useCallback(
    (
      proposalId: string,
      templates: Array<{
        id: string;
        label: string;
        percentage: number;
        dueTrigger: string;
      }>
    ) => {
      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) => {
          if (p.id !== proposalId) return p;
          return {
            ...p,
            milestones: buildMilestones(p.totals.quotedRevenue, templates),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [commitState]
  );

  const requestClientClarifications = useCallback(
    (proposalId: string, recipientEmail: string) => {
      const target = state.proposals.find((p) => p.id === proposalId);
      if (!target) return;

      const now = new Date().toISOString();
      const outboxItem: OutboxEvent = {
        id: makeId("out"),
        channel: "EMAIL",
        recipient: recipientEmail.trim() || "client-stakeholders@company.example",
        payload: {
          subject: `Scope Clarifications - ${target.projectTitle}`,
          body: target.clarificationEmail,
          ambiguityCount: target.ambiguities.length,
        },
        status: "QUEUED",
        createdAt: now,
      };

      const auditItem: AuditEntry = {
        id: makeId("aud"),
        actor: "Solutions Lead",
        action: "CLARIFICATION_QUEUED",
        targetId: proposalId,
        summary: `Queued client clarification email (${target.ambiguities.length} questions) to ${outboxItem.recipient}.`,
        createdAt: now,
      };

      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) =>
          p.id === proposalId
            ? { ...p, status: "CLARIFICATION_REQUESTED", updatedAt: now }
            : p
        ),
        outbox: [outboxItem, ...prev.outbox].slice(0, 50),
        auditLog: [auditItem, ...prev.auditLog].slice(0, 50),
      }));
    },
    [commitState, state.proposals]
  );

  const approveAndLaunchKickoff = useCallback(
    async (
      proposalId: string,
      options?: { partnerOverride?: boolean; webhookUrl?: string }
    ): Promise<{ ok: boolean; message: string }> => {
      const target = state.proposals.find((p) => p.id === proposalId);
      if (!target) {
        return { ok: false, message: "Proposal not found." };
      }

      if (
        !target.totals.canAutoSend &&
        !options?.partnerOverride
      ) {
        return {
          ok: false,
          message: `Blocked by margin guardrail (${target.totals.effectiveMarginPercent}% < ${target.totals.minMarginPercent}%). Adjust rates/discount or confirm Partner Override.`,
        };
      }

      const now = new Date().toISOString();
      const effectiveWebhook = (options?.webhookUrl || byok.webhookUrl || "").trim();
      let webhookStatus: OutboxEvent["status"] = "QUEUED";
      let webhookDetail = "Queued in local Outbox.";

      if (effectiveWebhook) {
        const res = await fetch("/api/webhooks/dispatch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            webhookUrl: effectiveWebhook,
            channel: "WEBHOOK",
            eventType: "PROJECT_KICKOFF_APPROVED",
            payload: {
              proposalId: target.id,
              clientName: target.clientName,
              projectTitle: target.projectTitle,
              quotedRevenue: target.totals.quotedRevenue,
              currency: target.currency,
              bufferedHours: target.totals.bufferedHours,
              effectiveMarginPercent: target.totals.effectiveMarginPercent,
              milestones: target.milestones,
            },
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          return {
            ok: false,
            message: data.error || "Webhook dispatch failed SSRF or network validation.",
          };
        }
        webhookStatus = data.delivered ? "SENT" : "FAILED";
        webhookDetail = data.delivered
          ? `Dispatched live HTTPS kickoff to ${data.targetHost}.`
          : `Webhook target ${data.targetHost} returned HTTP ${data.statusCode}.`;
      }

      const slackEvent: OutboxEvent = {
        id: makeId("out"),
        channel: "SLACK",
        recipient: "#delivery-kickoffs",
        payload: {
          projectTitle: target.projectTitle,
          clientName: target.clientName,
          bufferedHours: target.totals.bufferedHours,
          sprintWeeks: target.sprintWeeks,
        },
        status: "QUEUED",
        createdAt: now,
      };

      const webhookEvent: OutboxEvent = {
        id: makeId("out"),
        channel: "WEBHOOK",
        recipient: effectiveWebhook || "internal-kickoff-bus",
        payload: {
          eventType: "PROJECT_KICKOFF_APPROVED",
          quotedRevenue: target.totals.quotedRevenue,
          currency: target.currency,
          partnerOverride: Boolean(options?.partnerOverride),
        },
        status: webhookStatus,
        createdAt: now,
      };

      const auditEntry: AuditEntry = {
        id: makeId("aud"),
        actor: options?.partnerOverride ? "Managing Partner" : "Solutions Lead",
        action: "KICKOFF_LAUNCHED",
        targetId: proposalId,
        summary: `Approved SOW & launched kickoff for ${target.projectTitle} (${target.totals.effectiveMarginPercent}% margin). ${webhookDetail}`,
        createdAt: now,
      };

      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) =>
          p.id === proposalId
            ? { ...p, status: "KICKOFF_LAUNCHED", updatedAt: now }
            : p
        ),
        outbox: [webhookEvent, slackEvent, ...prev.outbox].slice(0, 50),
        auditLog: [auditEntry, ...prev.auditLog].slice(0, 50),
      }));

      return {
        ok: true,
        message: `Kickoff launched for ${target.projectTitle}. ${webhookDetail}`,
      };
    },
    [byok.webhookUrl, commitState, state.proposals]
  );

  const updateRateCards = useCallback(
    (rateCards: RoleRate[]) => {
      commitState((prev) => ({
        ...prev,
        rateCards,
        proposals: prev.proposals.map((p) =>
          recalculateProposal(p, rateCards, prev.policy, prev.deals)
        ),
        auditLog: [
          {
            id: makeId("aud"),
            actor: "Studio Admin",
            action: "RATE_CARD_UPDATED",
            targetId: "rate_cards",
            summary: "Updated studio role bill/cost rates and weekly capacity.",
            createdAt: new Date().toISOString(),
          },
          ...prev.auditLog,
        ].slice(0, 50),
      }));
    },
    [commitState]
  );

  const updatePolicy = useCallback(
    (policy: StudioPolicy) => {
      commitState((prev) => ({
        ...prev,
        policy,
        proposals: prev.proposals.map((p) =>
          recalculateProposal(p, prev.rateCards, policy, prev.deals)
        ),
        auditLog: [
          {
            id: makeId("aud"),
            actor: "Studio Admin",
            action: "POLICY_UPDATED",
            targetId: "policy",
            summary: `Updated minimum margin guardrail to ${policy.minMarginPercent}% and max contingency to ${Math.round(policy.maxContingencyRate * 100)}%.`,
            createdAt: new Date().toISOString(),
          },
          ...prev.auditLog,
        ].slice(0, 50),
      }));
    },
    [commitState]
  );

  const addDeal = useCallback(
    (deal: Omit<StudioDeal, "id">) => {
      const nextDeal: StudioDeal = { ...deal, id: makeId("deal") };
      commitState((prev) => {
        const deals = [...prev.deals, nextDeal];
        return {
          ...prev,
          deals,
          proposals: prev.proposals.map((p) =>
            recalculateProposal(p, prev.rateCards, prev.policy, deals)
          ),
        };
      });
    },
    [commitState]
  );

  const updateDeal = useCallback(
    (deal: StudioDeal) => {
      commitState((prev) => {
        const deals = prev.deals.map((d) => (d.id === deal.id ? deal : d));
        return {
          ...prev,
          deals,
          proposals: prev.proposals.map((p) =>
            recalculateProposal(p, prev.rateCards, prev.policy, deals)
          ),
        };
      });
    },
    [commitState]
  );

  const removeDeal = useCallback(
    (dealId: string) => {
      commitState((prev) => {
        const deals = prev.deals.filter((d) => d.id !== dealId);
        return {
          ...prev,
          deals,
          proposals: prev.proposals.map((p) =>
            recalculateProposal(p, prev.rateCards, prev.policy, deals)
          ),
        };
      });
    },
    [commitState]
  );

  const addWorkPackage = useCallback(
    (proposalId: string, pkg: Omit<WorkPackageItem, "id">) => {
      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) => {
          if (p.id !== proposalId) return p;
          const nextPkg: WorkPackageItem = { ...pkg, id: makeId("wp") };
          return recalculateProposal(
            { ...p, workPackages: [...p.workPackages, nextPkg] },
            prev.rateCards,
            prev.policy,
            prev.deals
          );
        }),
      }));
    },
    [commitState]
  );

  const removeWorkPackage = useCallback(
    (proposalId: string, packageId: string) => {
      commitState((prev) => ({
        ...prev,
        proposals: prev.proposals.map((p) => {
          if (p.id !== proposalId || p.workPackages.length <= 1) return p;
          return recalculateProposal(
            {
              ...p,
              workPackages: p.workPackages.filter((wp) => wp.id !== packageId),
            },
            prev.rateCards,
            prev.policy,
            prev.deals
          );
        }),
      }));
    },
    [commitState]
  );

  const deleteProposal = useCallback(
    (proposalId: string) => {
      commitState((prev) => {
        const remaining = prev.proposals.filter((p) => p.id !== proposalId);
        const nextActive =
          prev.activeProposalId === proposalId
            ? (remaining[0]?.id ?? null)
            : prev.activeProposalId;
        return {
          ...prev,
          proposals: remaining,
          activeProposalId: nextActive,
          auditLog: [
            {
              id: makeId("aud"),
              actor: "Solutions Lead",
              action: "PROPOSAL_DELETED",
              targetId: proposalId,
              summary: `Removed proposal ${proposalId} from active pipeline.`,
              createdAt: new Date().toISOString(),
            },
            ...prev.auditLog,
          ].slice(0, 50),
        };
      });
    },
    [commitState]
  );

  const resetWorkspace = useCallback(() => {
    const fresh = resetLocalWorkspace();
    setState(fresh);
    fetch("/api/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fresh),
    }).catch(() => {
      // Local storage remains authoritative in local mode
    });
  }, []);

  const activeProposal =
    state.proposals.find((p) => p.id === state.activeProposalId) ??
    state.proposals[0] ??
    null;

  return (
    <WorkspaceContext.Provider
      value={{
        state,
        hydrated,
        byok,
        activeProposal,
        setActiveProposalId,
        setByok,
        analyzeAndCreateProposal,
        updateProposalConfig,
        insertAssumptionClause,
        removeAssumptionClause,
        addWorkPackage,
        removeWorkPackage,
        deleteProposal,
        updateMilestoneTemplates,
        requestClientClarifications,
        approveAndLaunchKickoff,
        updateRateCards,
        updatePolicy,
        addDeal,
        updateDeal,
        removeDeal,
        resetWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  }
  return ctx;
}
