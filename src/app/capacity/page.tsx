"use client";

import React, { useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import type { RoleRate, StudioDeal, StudioPolicy } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/storage/store";

export default function StudioCapacityPage() {
  const {
    state,
    updateRateCards,
    updatePolicy,
    addDeal,
    updateDeal,
    removeDeal,
  } = useWorkspace();

  const [newClient, setNewClient] = useState("");
  const [newProject, setNewProject] = useState("");
  const [newWeeklyHours, setNewWeeklyHours] = useState(40);
  const [newStartWeek, setNewStartWeek] = useState(1);
  const [newEndWeek, setNewEndWeek] = useState(4);
  const [notice, setNotice] = useState("");

  const totalWeeklyCapacity = state.rateCards.reduce(
    (sum, card) => sum + card.weeklyCapacityHours,
    0
  );

  const weeklyLoad = Array.from({ length: 8 }, (_, idx) => {
    const week = idx + 1;
    const allocated = state.deals
      .filter(
        (d) =>
          d.status === "ACTIVE" && d.startWeek <= week && d.endWeek >= week
      )
      .reduce((sum, d) => sum + d.weeklyHours, 0);
    const pct =
      totalWeeklyCapacity > 0
        ? Math.min(130, Math.round((allocated / totalWeeklyCapacity) * 100))
        : 0;
    return { week, allocated, pct };
  });

  const handleRateChange = (
    idx: number,
    field: keyof Pick<
      RoleRate,
      "billRateEur" | "costRateEur" | "weeklyCapacityHours"
    >,
    value: string
  ) => {
    const num = Math.max(0, Number(value) || 0);
    const updated = state.rateCards.map((card, i) =>
      i === idx ? { ...card, [field]: num } : card
    );
    updateRateCards(updated);
  };

  const handlePolicyChange = <K extends keyof StudioPolicy>(
    field: K,
    value: StudioPolicy[K]
  ) => {
    updatePolicy({ ...state.policy, [field]: value });
  };

  const handleAddDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.trim() || !newProject.trim()) return;
    addDeal({
      clientName: newClient.trim(),
      projectName: newProject.trim(),
      weeklyHours: Math.max(1, newWeeklyHours),
      startWeek: Math.max(1, newStartWeek),
      endWeek: Math.max(newStartWeek, newEndWeek),
      status: "ACTIVE",
    });
    setNewClient("");
    setNewProject("");
    setNotice("Added active studio deal and recalculated proposal capacity checks.");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Studio Rate Cards, Capacity & Policy Rules
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure role hourly rates, minimum gross margin guardrails, and weekly engineering commitments.
        </p>
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900"
        >
          {notice}
        </p>
      )}

      {/* Rate Card Table + Policy Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Role Rate Card & Weekly Velocity
            </h2>
            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
              Total Studio Capacity: {totalWeeklyCapacity}h / week
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-5 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Bill Rate (EUR/h)</th>
                  <th className="px-4 py-3 text-right">Cost Rate (EUR/h)</th>
                  <th className="px-4 py-3 text-right">Role Margin</th>
                  <th className="px-5 py-3 text-right">Weekly Cap (h)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.rateCards.map((card, idx) => {
                  const roleMargin =
                    card.billRateEur > 0
                      ? Math.round(
                          ((card.billRateEur - card.costRateEur) /
                            card.billRateEur) *
                            1000
                        ) / 10
                      : 0;
                  return (
                    <tr key={card.role}>
                      <td className="px-5 py-3">
                        <span className="font-semibold text-slate-900">
                          {card.role}
                        </span>{" "}
                        <span className="text-slate-600">- {card.label}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={10}
                          max={1000}
                          aria-label={`${card.label} bill rate EUR`}
                          value={card.billRateEur}
                          onChange={(e) =>
                            handleRateChange(idx, "billRateEur", e.target.value)
                          }
                          className="w-20 rounded border bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          type="number"
                          min={5}
                          max={800}
                          aria-label={`${card.label} cost rate EUR`}
                          value={card.costRateEur}
                          onChange={(e) =>
                            handleRateChange(idx, "costRateEur", e.target.value)
                          }
                          className="w-20 rounded border bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 tabular-nums"
                        />
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          roleMargin < state.policy.minMarginPercent
                            ? "text-[#b91c1c]"
                            : "text-[#15803d]"
                        }`}
                      >
                        {roleMargin}%
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          max={400}
                          aria-label={`${card.label} weekly capacity hours`}
                          value={card.weeklyCapacityHours}
                          onChange={(e) =>
                            handleRateChange(
                              idx,
                              "weeklyCapacityHours",
                              e.target.value
                            )
                          }
                          className="w-20 rounded border bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 tabular-nums"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-semibold text-slate-900">
            Commercial Policy Guardrails
          </h2>
          <div className="mt-4 space-y-4 text-xs">
            <div>
              <label
                htmlFor="policy-min-margin"
                className="block font-semibold text-slate-700"
              >
                Minimum Gross Margin Threshold (%)
              </label>
              <input
                id="policy-min-margin"
                type="number"
                min={10}
                max={80}
                value={state.policy.minMarginPercent}
                onChange={(e) =>
                  handlePolicyChange(
                    "minMarginPercent",
                    Math.max(10, Math.min(80, Number(e.target.value) || 35))
                  )
                }
                className="mt-1 w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="policy-max-buffer"
                className="block font-semibold text-slate-700"
              >
                Contingency Buffer Cap (%)
              </label>
              <input
                id="policy-max-buffer"
                type="number"
                min={5}
                max={50}
                value={Math.round(state.policy.maxContingencyRate * 100)}
                onChange={(e) =>
                  handlePolicyChange(
                    "maxContingencyRate",
                    Math.max(0.05, Math.min(0.5, (Number(e.target.value) || 25) / 100))
                  )
                }
                className="mt-1 w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="policy-fx"
                className="block font-semibold text-slate-700"
              >
                EUR to USD Conversion Rate
              </label>
              <input
                id="policy-fx"
                type="number"
                step="0.01"
                min={0.5}
                max={2.5}
                value={state.policy.fxUsdPerEur}
                onChange={(e) =>
                  handlePolicyChange(
                    "fxUsdPerEur",
                    Math.max(0.5, Math.min(2.5, Number(e.target.value) || 1.08))
                  )
                }
                className="mt-1 w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-800">
              <input
                type="checkbox"
                checked={state.policy.autoSendBlockedBelowMinMargin}
                onChange={(e) =>
                  handlePolicyChange(
                    "autoSendBlockedBelowMinMargin",
                    e.target.checked
                  )
                }
              />
              <span>Block auto-kickoff below minimum margin</span>
            </label>
          </div>
        </section>
      </div>

      {/* 8-Week Allocation Forecast + Active Deals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">
            8-Week Studio Capacity Utilization
          </h2>
          <div className="mt-4 space-y-3">
            {weeklyLoad.map((row) => {
              const overloaded = row.allocated > totalWeeklyCapacity;
              return (
                <div key={row.week} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between font-medium text-slate-800 tabular-nums">
                    <span>Week {row.week}</span>
                    <span>
                      {row.allocated}h / {totalWeeklyCapacity}h ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        overloaded
                          ? "bg-[#b91c1c]"
                          : row.pct >= 80
                            ? "bg-[#c2410c]"
                            : "bg-[#1d4ed8]"
                      }`}
                      style={{ width: `${Math.min(100, row.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-base font-semibold text-slate-900">
            Active & Tentative Studio Deals
          </h2>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2">Deal</th>
                  <th className="px-3 py-2 text-right">Weekly Hours</th>
                  <th className="px-3 py-2 text-center">Weeks</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.deals.map((deal) => (
                  <tr key={deal.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {deal.projectName}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {deal.clientName}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {deal.weeklyHours}h/wk
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono tabular-nums">
                      W{deal.startWeek}..W{deal.endWeek}
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Status for ${deal.projectName}`}
                        value={deal.status}
                        onChange={(e) =>
                          updateDeal({
                            ...deal,
                            status: e.target.value as StudioDeal["status"],
                          })
                        }
                        className="rounded border bg-white px-2 py-1 text-xs text-slate-900"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="TENTATIVE">Tentative</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeDeal(deal.id)}
                        aria-label={`Remove ${deal.projectName}`}
                        className="cursor-pointer rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddDeal}
            className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-200 pt-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label htmlFor="deal-client" className="sr-only">
                Client Name
              </label>
              <input
                id="deal-client"
                type="text"
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="Client name"
                className="w-full rounded border bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="deal-project" className="sr-only">
                Project Name
              </label>
              <input
                id="deal-project"
                type="text"
                value={newProject}
                onChange={(e) => setNewProject(e.target.value)}
                placeholder="Project name"
                className="w-full rounded border bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="deal-hours" className="sr-only">
                Weekly Hours
              </label>
              <input
                id="deal-hours"
                type="number"
                min={1}
                max={400}
                value={newWeeklyHours}
                onChange={(e) => setNewWeeklyHours(Number(e.target.value) || 40)}
                placeholder="h/wk"
                className="w-full rounded border bg-white px-2 py-1.5 font-mono text-xs tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="deal-end-week" className="sr-only">
                End Week
              </label>
              <input
                id="deal-end-week"
                type="number"
                min={1}
                max={26}
                value={newEndWeek}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 4);
                  setNewStartWeek(1);
                  setNewEndWeek(val);
                }}
                placeholder="End Wk"
                className="w-full rounded border bg-white px-2 py-1.5 font-mono text-xs tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="no-wrap-control inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded bg-[#1d4ed8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e40af]"
              >
                <Plus size={14} />
                <span>Add Deal</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
