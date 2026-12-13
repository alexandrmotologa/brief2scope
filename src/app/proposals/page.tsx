"use client";

import React, { useState } from "react";
import {
  CheckCircle,
  DownloadSimple,
  Plus,
  Printer,
  RocketLaunch,
  ShieldWarning,
  SpinnerGap,
  Trash,
} from "@phosphor-icons/react";
import { ProposalStatusBadge } from "@/components/shared/StatusBadge";
import { useWorkspace } from "@/lib/storage/store";
import {
  buildSowMarkdown,
  buildSowPlainText,
  buildWbsCsv,
  formatMoney,
  triggerBrowserDownload,
} from "@/lib/utils/download";

export default function ProposalsAndSowPage() {
  const {
    state,
    byok,
    activeProposal,
    setActiveProposalId,
    updateMilestoneTemplates,
    removeAssumptionClause,
    approveAndLaunchKickoff,
  } = useWorkspace();

  if (!activeProposal) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-800">
          No scoped proposal available yet. Go to Brief Scoping to create one.
        </p>
      </div>
    );
  }

  return (
    <ProposalSowView
      key={`${activeProposal.id}:${activeProposal.updatedAt}:${byok.webhookUrl}`}
      proposals={state.proposals}
      activeProposal={activeProposal}
      defaultWebhookUrl={byok.webhookUrl}
      setActiveProposalId={setActiveProposalId}
      updateMilestoneTemplates={updateMilestoneTemplates}
      removeAssumptionClause={removeAssumptionClause}
      approveAndLaunchKickoff={approveAndLaunchKickoff}
    />
  );
}

function ProposalSowView({
  proposals,
  activeProposal,
  defaultWebhookUrl,
  setActiveProposalId,
  updateMilestoneTemplates,
  removeAssumptionClause,
  approveAndLaunchKickoff,
}: {
  proposals: ReturnType<typeof useWorkspace>["state"]["proposals"];
  activeProposal: NonNullable<ReturnType<typeof useWorkspace>["activeProposal"]>;
  defaultWebhookUrl: string;
  setActiveProposalId: ReturnType<typeof useWorkspace>["setActiveProposalId"];
  updateMilestoneTemplates: ReturnType<typeof useWorkspace>["updateMilestoneTemplates"];
  removeAssumptionClause: ReturnType<typeof useWorkspace>["removeAssumptionClause"];
  approveAndLaunchKickoff: ReturnType<typeof useWorkspace>["approveAndLaunchKickoff"];
}) {
  const [milestoneDraft, setMilestoneDraft] = useState(
    activeProposal.milestones
  );
  const [partnerOverride, setPartnerOverride] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState(defaultWebhookUrl);
  const [launching, setLaunching] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const pctTotal = milestoneDraft.reduce((sum, m) => sum + m.percentage, 0);
  const marginBlocked =
    !activeProposal.totals.canAutoSend && !partnerOverride;

  const handleMilestoneChange = (
    idx: number,
    field: "label" | "percentage" | "dueTrigger",
    val: string
  ) => {
    setMilestoneDraft((prev) =>
      prev.map((m, i) =>
        i === idx
          ? {
              ...m,
              [field]:
                field === "percentage"
                  ? Math.max(0, Math.min(100, Number(val) || 0))
                  : val,
            }
          : m
      )
    );
  };

  const applyMilestones = () => {
    updateMilestoneTemplates(
      activeProposal.id,
      milestoneDraft.map((m) => ({
        id: m.id,
        label: m.label,
        percentage: m.percentage,
        dueTrigger: m.dueTrigger,
      }))
    );
    setFeedback({
      type: "success",
      text: "Updated milestone schedule (normalized to 100% of quoted investment).",
    });
  };

  const handleLaunchKickoff = async () => {
    setFeedback(null);
    setLaunching(true);
    try {
      const result = await approveAndLaunchKickoff(activeProposal.id, {
        partnerOverride,
        webhookUrl: webhookUrl.trim() || undefined,
      });
      setFeedback({
        type: result.ok ? "success" : "error",
        text: result.message,
      });
    } finally {
      setLaunching(false);
    }
  };

  const slug = activeProposal.projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return (
    <div className="space-y-6">
      {/* Top Toolbar (hidden during A4 print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Proposals, Milestones & Printable A4 SOW
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure milestone billing splits, inspect protective SOW assumptions, export artifacts, and trigger kickoff.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label
            htmlFor="sow-proposal-select"
            className="text-xs font-semibold text-slate-700"
          >
            Proposal:
          </label>
          <select
            id="sow-proposal-select"
            value={activeProposal.id}
            onChange={(e) => setActiveProposalId(e.target.value)}
            className="w-full max-w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 sm:w-auto sm:max-w-xs"
          >
            {proposals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.clientName} - {p.projectTitle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Controls & Kickoff Gate (hidden during A4 print) */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Payment Milestone Split
            </h2>
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                pctTotal === 100 ? "text-[#15803d]" : "text-[#c2410c]"
              }`}
            >
              Sum: {pctTotal}% (auto-balances to 100%)
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {milestoneDraft.map((ms, idx) => (
              <div
                key={ms.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-5">
                  <label
                    htmlFor={`ms-label-${ms.id}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Milestone Label
                  </label>
                  <input
                    id={`ms-label-${ms.id}`}
                    type="text"
                    value={ms.label}
                    onChange={(e) =>
                      handleMilestoneChange(idx, "label", e.target.value)
                    }
                    className="mt-1 w-full rounded border bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`ms-pct-${ms.id}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Share %
                  </label>
                  <input
                    id={`ms-pct-${ms.id}`}
                    type="number"
                    min={0}
                    max={100}
                    value={ms.percentage}
                    onChange={(e) =>
                      handleMilestoneChange(idx, "percentage", e.target.value)
                    }
                    className="mt-1 w-full rounded border bg-white px-2 py-1.5 font-mono text-xs text-slate-900 tabular-nums"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor={`ms-trigger-${ms.id}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Billing Trigger
                  </label>
                  <input
                    id={`ms-trigger-${ms.id}`}
                    type="text"
                    value={ms.dueTrigger}
                    onChange={(e) =>
                      handleMilestoneChange(idx, "dueTrigger", e.target.value)
                    }
                    className="mt-1 w-full rounded border bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={milestoneDraft.length <= 1}
                    onClick={() =>
                      setMilestoneDraft((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    aria-label={`Remove milestone ${ms.label}`}
                    className="cursor-pointer rounded border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Trash size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setMilestoneDraft((prev) => [
                    ...prev,
                    {
                      id: `ms_custom_${prev.length + 1}`,
                      label: `Milestone ${prev.length + 1}`,
                      percentage: 0,
                      amount: 0,
                      dueTrigger: "Upon milestone acceptance",
                    },
                  ])
                }
                className="no-wrap-control inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Plus size={14} aria-hidden="true" />
                <span>Add Milestone</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setMilestoneDraft([
                    {
                      id: "ms_deposit",
                      label: "Deposit / Kickoff",
                      percentage: 30,
                      amount: 0,
                      dueTrigger: "Upon SOW signature and sprint kickoff",
                    },
                    {
                      id: "ms_beta",
                      label: "Beta / Staging Delivery",
                      percentage: 40,
                      amount: 0,
                      dueTrigger: "Upon staging environment deployment and UAT start",
                    },
                    {
                      id: "ms_production",
                      label: "Production / Go-Live",
                      percentage: 30,
                      amount: 0,
                      dueTrigger: "Upon production release and final acceptance sign-off",
                    },
                  ])
                }
                className="no-wrap-control cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Reset 30 / 40 / 30
              </button>
            </div>

            <button
              type="button"
              onClick={applyMilestones}
              className="no-wrap-control cursor-pointer rounded-lg bg-[#1d4ed8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e40af]"
            >
              Apply Milestone Split
            </button>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Exports & Kickoff Gate
              </h2>
              <ProposalStatusBadge status={activeProposal.status} />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="no-wrap-control inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Printer size={15} />
                <span>Print A4 SOW</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerBrowserDownload(
                    `${slug || "brief2scope"}-wbs.csv`,
                    buildWbsCsv(activeProposal),
                    "text/csv;charset=utf-8"
                  )
                }
                className="no-wrap-control inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <DownloadSimple size={15} />
                <span>Export WBS CSV</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerBrowserDownload(
                    `${slug || "brief2scope"}-sow.md`,
                    buildSowMarkdown(activeProposal),
                    "text/markdown;charset=utf-8"
                  )
                }
                className="no-wrap-control inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <DownloadSimple size={15} />
                <span>Download .MD</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerBrowserDownload(
                    `${slug || "brief2scope"}-sow.txt`,
                    buildSowPlainText(activeProposal),
                    "text/plain;charset=utf-8"
                  )
                }
                className="no-wrap-control inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <DownloadSimple size={15} />
                <span>Download .TXT</span>
              </button>
            </div>

            {!activeProposal.totals.canAutoSend && (
              <div
                role="alert"
                className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900"
              >
                <div className="flex items-start gap-2 font-semibold">
                  <ShieldWarning size={16} className="mt-0.5 shrink-0" />
                  <span>
                    Blocked below {activeProposal.totals.minMarginPercent}% minimum margin (current: {activeProposal.totals.effectiveMarginPercent}%).
                  </span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={partnerOverride}
                    onChange={(e) => setPartnerOverride(e.target.checked)}
                  />
                  <span>Confirm Managing Partner Margin Override</span>
                </label>
              </div>
            )}

            <div>
              <label
                htmlFor="kickoff-webhook-url"
                className="block text-xs font-semibold text-slate-700"
              >
                Optional Kickoff Webhook URL (HTTPS, SSRF-checked)
              </label>
              <input
                id="kickoff-webhook-url"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="Leave blank to queue locally in Outbox"
                className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>

            {feedback && (
              <div
                role="status"
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  feedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-red-200 bg-red-50 text-red-900"
                }`}
              >
                <CheckCircle size={16} className="mt-0.5 shrink-0" />
                <span>{feedback.text}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={marginBlocked || launching}
            onClick={handleLaunchKickoff}
            className="no-wrap-control mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#15803d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {launching ? (
              <SpinnerGap size={16} className="animate-spin" />
            ) : (
              <RocketLaunch size={16} />
            )}
            <span>
              {launching
                ? "Launching Kickoff..."
                : "Approve Proposal & Launch Project Kickoff"}
            </span>
          </button>
        </section>
      </div>

      {/* Printable A4 SOW Document Preview */}
      <article className="print-only-sheet mx-auto max-w-4xl rounded-xl border border-slate-300 bg-white p-8 shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-300 pb-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Statement of Work & Commercial Scope
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              {activeProposal.projectTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              Prepared for <span className="font-semibold">{activeProposal.clientName}</span>
            </p>
          </div>
          <div className="text-right text-xs text-slate-600 tabular-nums">
            <div>Reference: {activeProposal.id}</div>
            <div>Sprint Estimate: {activeProposal.sprintWeeks} weeks</div>
            <div>Currency: {activeProposal.currency}</div>
          </div>
        </header>

        <section className="mt-6">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Work Breakdown Structure
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50 font-semibold text-slate-700">
                  <th className="px-3 py-2">Module & Deliverable</th>
                  <th className="px-2 py-2 text-right">FE</th>
                  <th className="px-2 py-2 text-right">BE</th>
                  <th className="px-2 py-2 text-right">AI</th>
                  <th className="px-2 py-2 text-right">QA</th>
                  <th className="px-2 py-2 text-right">PM</th>
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeProposal.workPackages.map((wp) => {
                  const total =
                    wp.hours.FE +
                    wp.hours.BE +
                    wp.hours.AI +
                    wp.hours.QA +
                    wp.hours.PM;
                  return (
                    <tr key={wp.id}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {wp.title}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {wp.description}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                        {wp.hours.FE}h
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                        {wp.hours.BE}h
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                        {wp.hours.AI}h
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                        {wp.hours.QA}h
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                        {wp.hours.PM}h
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                        {total}h
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
              Commercial Summary
            </h3>
            <dl className="mt-3 space-y-1.5 text-xs text-slate-700">
              <div className="flex justify-between">
                <dt>Base Engineering Hours</dt>
                <dd className="font-mono tabular-nums">
                  {activeProposal.totals.baseHours}h
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>
                  Risk Contingency (+
                  {Math.round(activeProposal.totals.contingencyRate * 100)}%)
                </dt>
                <dd className="font-mono tabular-nums">
                  +{activeProposal.totals.bufferHours}h
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Total Buffered Hours</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {activeProposal.totals.bufferedHours}h
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Commercial Discount</dt>
                <dd className="font-mono tabular-nums">
                  {activeProposal.discountPercent}%
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-900">
                <dt>Total Fixed-Price Quote</dt>
                <dd className="tabular-nums">
                  {formatMoney(
                    activeProposal.totals.quotedRevenue,
                    activeProposal.currency
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
              Payment Milestone Schedule
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              {activeProposal.milestones.map((ms) => (
                <li
                  key={ms.id}
                  className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {ms.label} ({ms.percentage}%)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {ms.dueTrigger}
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatMoney(ms.amount, activeProposal.currency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-6 border-t border-slate-200 pt-6">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Scope Assumptions & Protective Exclusions
          </h3>
          {activeProposal.assumptions.length === 0 ? (
            <p className="mt-2 text-xs text-slate-600">
              No custom exclusion clauses inserted yet. Use &ldquo;Insert Clarification Clause&rdquo; in Brief Scoping to lock protective scope terms.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs text-slate-800">
              {activeProposal.assumptions.map((asm) => (
                <li
                  key={asm.id}
                  className="flex items-start justify-between gap-3 rounded border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <span>{asm.clause}</span>
                  <button
                    type="button"
                    onClick={() =>
                      removeAssumptionClause(activeProposal.id, asm.id)
                    }
                    aria-label={`Remove assumption clause: ${asm.clause.slice(0, 48)}`}
                    className="no-print cursor-pointer text-slate-500 hover:text-red-700"
                  >
                    <Trash size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </div>
  );
}
