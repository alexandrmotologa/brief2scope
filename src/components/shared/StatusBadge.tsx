"use client";

import React from "react";
import type {
  AmbiguitySeverity,
  ProposalStatus,
} from "@/lib/domain/types";

const PROPOSAL_STATUS_META: Record<
  ProposalStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: "Draft Scope",
    className: "border-slate-300 bg-slate-100 text-slate-800",
  },
  CLARIFICATION_REQUESTED: {
    label: "Clarification Sent",
    className: "border-blue-200 bg-blue-50 text-blue-800",
  },
  NEEDS_PARTNER_APPROVAL: {
    label: "Partner Approval Required",
    className: "border-red-200 bg-red-50 text-red-800",
  },
  APPROVED: {
    label: "Approved for SOW",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  KICKOFF_LAUNCHED: {
    label: "Kickoff Launched",
    className: "border-emerald-300 bg-emerald-100 text-emerald-900",
  },
};

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  const meta = PROPOSAL_STATUS_META[status];
  return (
    <span
      className={`no-wrap-control inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

const SEVERITY_META: Record<
  AmbiguitySeverity,
  { label: string; className: string }
> = {
  high: {
    label: "High Risk (+10%)",
    className: "border-red-200 bg-red-50 text-red-800",
  },
  medium: {
    label: "Medium Risk (+6%)",
    className: "border-orange-200 bg-orange-50 text-orange-800",
  },
  low: {
    label: "Low Risk (+3%)",
    className: "border-amber-200 bg-amber-50 text-amber-900",
  },
};

export function SeverityBadge({ severity }: { severity: AmbiguitySeverity }) {
  const meta = SEVERITY_META[severity];
  return (
    <span
      className={`no-wrap-control inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
