"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle,
  Clock,
  PaperPlaneTilt,
  ShieldWarning,
  Trash,
  UsersThree,
} from "@phosphor-icons/react";
import { ProposalStatusBadge } from "@/components/shared/StatusBadge";
import { useWorkspace } from "@/lib/storage/store";
import { formatMoney } from "@/lib/utils/download";

export default function CommandCenterPage() {
  const router = useRouter();
  const { state, hydrated, setActiveProposalId, deleteProposal } = useWorkspace();

  const pendingProposals = state.proposals.filter(
    (p) => p.status !== "KICKOFF_LAUNCHED"
  );

  const totalPipelineEur = state.proposals.reduce((sum, p) => {
    const valEur =
      p.currency === "USD"
        ? p.totals.quotedRevenue / state.policy.fxUsdPerEur
        : p.totals.quotedRevenue;
    return sum + valEur;
  }, 0);

  const totalRiskFlags = state.proposals.reduce(
    (sum, p) => sum + p.ambiguities.length,
    0
  );

  const openProposal = (id: string, path: "/scoping" | "/proposals") => {
    setActiveProposalId(id);
    router.push(path);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Scoping Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track client brief intake, scope-creep flags, gross margin locks, and kickoff dispatches.
          </p>
        </div>

        <Link
          href="/scoping"
          className="no-wrap-control inline-flex items-center gap-2 rounded-lg bg-[#1d4ed8] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1e40af]"
        >
          <span>New Brief Scope</span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {/* Primary KPI Strip: lead metric carries primary visual emphasis */}
      <section
        aria-label="Pipeline metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Link
          href="/proposals"
          className="flex flex-col justify-between rounded-xl border border-[#1d4ed8]/30 bg-white p-5 transition-colors hover:border-[#1d4ed8]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#1d4ed8]">
            <span>Total Scoped Pipeline</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {hydrated ? formatMoney(totalPipelineEur, "EUR") : "EUR 0.00"}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Across {state.proposals.length} active brief estimate(s)
          </p>
        </Link>

        <Link
          href="/scoping"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Proposals Pending Review</span>
            <Clock size={16} aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {pendingProposals.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Awaiting clarification or partner approval
          </p>
        </Link>

        <Link
          href="/scoping"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Risk Flags Caught</span>
            <ShieldWarning size={16} aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {totalRiskFlags}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Scope-creep traps isolated before SOW
          </p>
        </Link>

        <Link
          href="/capacity"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Hours Saved vs. Manual</span>
            <UsersThree size={16} aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {state.metrics.hoursSavedTotal.toFixed(1)}h
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Benchmark: {state.metrics.manualHoursPerBrief}h manual scoping/brief
          </p>
        </Link>
      </section>

      {/* Active Scoped Proposals Table */}
      <section className="min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Active Scoped Proposals
          </h2>
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            Minimum Margin Guardrail: {state.policy.minMarginPercent}%
          </span>
        </div>

        {state.proposals.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No scoped proposals in this workspace yet. Start from{" "}
            <Link href="/scoping" className="font-semibold text-[#1d4ed8] underline">
              Brief Scoping
            </Link>
            .
          </div>
        ) : (
          <>
            {/* Mobile & tablet cards */}
            <div className="divide-y divide-slate-200 lg:hidden">
          {state.proposals.map((prop) => {
            const marginLow =
              prop.totals.effectiveMarginPercent < prop.totals.minMarginPercent;
            return (
              <div key={prop.id} className="space-y-2.5 p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {prop.projectTitle}
                    </div>
                    <div className="text-xs text-slate-600">
                      {prop.clientName} &bull; {prop.ambiguities.length} risk flag(s)
                    </div>
                  </div>
                  <ProposalStatusBadge status={prop.status} />
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                  <span className="font-mono text-slate-700">
                    {prop.totals.bufferedHours}h
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatMoney(prop.totals.quotedRevenue, prop.currency)}
                  </span>
                  <span
                    className={`font-semibold ${
                      marginLow ? "text-[#b91c1c]" : "text-[#15803d]"
                    }`}
                  >
                    {prop.totals.effectiveMarginPercent}% margin
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openProposal(prop.id, "/scoping")}
                    className="no-wrap-control cursor-pointer rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Edit Scope
                    <span className="sr-only">
                      {" "}
                      mobile for {prop.projectTitle}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openProposal(prop.id, "/proposals")}
                    className="no-wrap-control cursor-pointer rounded-md bg-[#1d4ed8] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1e40af]"
                  >
                    SOW & Kickoff
                    <span className="sr-only">
                      {" "}
                      mobile for {prop.projectTitle}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProposal(prop.id)}
                    aria-label={`Delete proposal ${prop.projectTitle} (mobile)`}
                    className="no-wrap-control inline-flex cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Client & Project</th>
                <th className="px-4 py-3 text-right">Buffered Effort</th>
                <th className="px-4 py-3 text-right">Quoted Value</th>
                <th className="px-4 py-3 text-right">Effective Margin</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {state.proposals.map((prop) => {
                const marginLow =
                  prop.totals.effectiveMarginPercent <
                  prop.totals.minMarginPercent;
                return (
                  <tr key={prop.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {prop.projectTitle}
                      </div>
                      <div className="text-xs text-slate-600">
                        {prop.clientName} &bull; {prop.ambiguities.length} risk flag(s)
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                      {prop.totals.bufferedHours}h
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                      {formatMoney(prop.totals.quotedRevenue, prop.currency)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-semibold tabular-nums ${
                        marginLow ? "text-[#b91c1c]" : "text-[#15803d]"
                      }`}
                    >
                      {prop.totals.effectiveMarginPercent}%
                    </td>
                    <td className="px-4 py-3.5">
                      <ProposalStatusBadge status={prop.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openProposal(prop.id, "/scoping")}
                          className="no-wrap-control cursor-pointer rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit Scope
                          <span className="sr-only">
                            {" "}
                            for {prop.projectTitle}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openProposal(prop.id, "/proposals")}
                          className="no-wrap-control cursor-pointer rounded-md bg-[#1d4ed8] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1e40af]"
                        >
                          SOW & Kickoff
                          <span className="sr-only">
                            {" "}
                            for {prop.projectTitle}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProposal(prop.id)}
                          aria-label={`Delete proposal ${prop.projectTitle}`}
                          className="no-wrap-control inline-flex cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
          </>
        )}
      </section>

      {/* Autopilot vs Human Gate Matrix + Audit & Outbox */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">
            Autopilot vs. Human Gate Matrix
          </h2>
          <div className="mt-4 space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
                <CheckCircle size={15} className="text-[#15803d]" aria-hidden="true" />
                <span>Automated Engine Scope</span>
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                <li>PDF, DOCX, TXT, and EML text extraction up to 20,000 chars</li>
                <li>Role WBS breakdown across FE, BE, AI, QA, and PM</li>
                <li>Scope-creep flagging with +3% / +6% / +10% contingency math</li>
                <li>Gross margin guardrail and studio weekly capacity check</li>
              </ul>
            </div>

            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#1d4ed8]">
                <ShieldWarning size={15} aria-hidden="true" />
                <span>Human Approval Gates</span>
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                <li>Review and override WBS role hours and discount percentages</li>
                <li>Insert protective exclusion clauses into SOW Assumptions</li>
                <li>Send client clarification emails before fixed-price sign-off</li>
                <li>Partner override required whenever margin falls below {state.policy.minMarginPercent}%</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Audit Trail & Integration Outbox
            </h2>
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              {state.outbox.length} queued/sent event(s)
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Recent Audit Decisions
              </h3>
              <ul className="mt-2 space-y-2">
                {state.auditLog.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{entry.actor}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {entry.createdAt.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{entry.summary}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Outbox Dispatches
              </h3>
              <ul className="mt-2 space-y-2">
                {state.outbox.slice(0, 5).map((evt) => (
                  <li
                    key={evt.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <PaperPlaneTilt size={13} aria-hidden="true" />
                        <span>{evt.channel}</span>
                      </span>
                      <span
                        className={`no-wrap-control rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                          evt.status === "SENT"
                            ? "bg-emerald-100 text-emerald-800"
                            : evt.status === "FAILED"
                              ? "bg-red-100 text-red-800"
                              : "bg-slate-200 text-slate-800"
                        }`}
                      >
                        {evt.status === "SENT"
                          ? "Delivered"
                          : evt.status === "FAILED"
                            ? "Failed"
                            : "Queued"}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-600">
                      To: {evt.recipient}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
