"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  FileArrowUp,
  PaperPlaneTilt,
  Plus,
  PlusCircle,
  ShieldWarning,
  SpinnerGap,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  ProposalStatusBadge,
  SeverityBadge,
} from "@/components/shared/StatusBadge";
import { BRIEF_PRESETS } from "@/lib/data/seed";
import { ROLE_CODES, type CurrencyCode, type RoleCode } from "@/lib/domain/types";
import { useWorkspace } from "@/lib/storage/store";
import { formatMoney } from "@/lib/utils/download";

export default function ScopingWorkbenchPage() {
  const {
    state,
    activeProposal,
    setActiveProposalId,
    analyzeAndCreateProposal,
    updateProposalConfig,
    insertAssumptionClause,
    removeAssumptionClause,
    addWorkPackage,
    removeWorkPackage,
    requestClientClarifications,
  } = useWorkspace();

  // Intake form strictly starts empty per specification
  const [briefText, setBriefText] = useState("");
  const [clientName, setClientName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(state.currency);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [sprintWeeks, setSprintWeeks] = useState(state.policy.defaultSprintWeeks);
  const [includeBufferInPrice, setIncludeBufferInPrice] = useState(true);

  const [uploadingFile, setUploadingFile] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [noticeMsg, setNoticeMsg] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [showAddPackage, setShowAddPackage] = useState(false);
  const [newPkgTitle, setNewPkgTitle] = useState("");
  const [newPkgModule, setNewPkgModule] = useState("Custom Scope");
  const [newPkgHours, setNewPkgHours] = useState({
    FE: 8,
    BE: 16,
    AI: 0,
    QA: 6,
    PM: 4,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg("");
    setNoticeMsg("");
    setUploadingFile(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/ai/parse-brief-file", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not extract text from uploaded file.");
        return;
      }
      setBriefText(data.text);
      setNoticeMsg(
        `Extracted ${data.charCount.toLocaleString()} characters from ${data.fileName}${
          data.truncated ? " (trimmed to 20,000-character limit)" : ""
        }.`
      );
    } catch {
      setErrorMsg("Network error while uploading file.");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const applyPreset = (presetId: string) => {
    const preset = BRIEF_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setErrorMsg("");
    setBriefText(preset.briefText);
    setClientName(preset.clientName);
    setProjectTitle(preset.projectTitle);
    setSprintWeeks(preset.sprintWeeks);
    setNoticeMsg(`Loaded sample brief: ${preset.label}. Click Analyze Brief to scope.`);
  };

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setNoticeMsg("");
    if (briefText.trim().length < 10) {
      setErrorMsg("Enter or upload a brief with at least 10 characters.");
      return;
    }

    setAnalyzing(true);
    try {
      const created = await analyzeAndCreateProposal({
        briefText: briefText.trim(),
        clientName: clientName.trim() || undefined,
        projectTitle: projectTitle.trim() || undefined,
        currency,
        discountPercent,
        includeBufferInPrice,
        sprintWeeks,
      });
      setNoticeMsg(
        `Scoped "${created.projectTitle}" (${created.totals.bufferedHours}h buffered, ${created.ambiguities.length} risk flags).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to analyze project brief."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRoleHourChange = (
    pkgId: string,
    role: RoleCode,
    value: string
  ) => {
    if (!activeProposal) return;
    const numeric = Math.max(0, Math.min(2000, Number.parseFloat(value) || 0));
    const nextPackages = activeProposal.workPackages.map((wp) =>
      wp.id === pkgId
        ? { ...wp, hours: { ...wp.hours, [role]: numeric } }
        : wp
    );
    updateProposalConfig(activeProposal.id, { workPackages: nextPackages });
  };

  const handleCopyEmail = async () => {
    if (!activeProposal) return;
    try {
      await navigator.clipboard.writeText(activeProposal.clarificationEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Brief Intake & Scope Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload a client PDF, DOCX, TXT, or EML brief to extract role WBS hours, ambiguity flags, and margin checks.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label
            htmlFor="active-proposal-select"
            className="text-xs font-semibold text-slate-700"
          >
            Active Estimate:
          </label>
          <select
            id="active-proposal-select"
            value={activeProposal?.id ?? ""}
            onChange={(e) => setActiveProposalId(e.target.value)}
            className="w-full max-w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 sm:w-auto sm:max-w-xs"
          >
            {state.proposals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.clientName} - {p.projectTitle}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Clean Empty-Default Brief Intake & Rate Parameters */}
        <section className="min-w-0 space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Client Brief Intake
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Start with a clean dropzone or load one of three studio brief presets.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {BRIEF_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="no-wrap-control cursor-pointer rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-dashed border-slate-400 bg-slate-50 p-4 text-center">
            <input
              ref={fileInputRef}
              id="brief-file-upload"
              type="file"
              accept=".pdf,.docx,.txt,.md,.eml"
              className="sr-only"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
            <label
              htmlFor="brief-file-upload"
              className="inline-flex cursor-pointer flex-col items-center gap-1.5 text-sm font-medium text-slate-800"
            >
              {uploadingFile ? (
                <SpinnerGap size={22} className="animate-spin text-[#1d4ed8]" />
              ) : (
                <FileArrowUp size={22} className="text-[#1d4ed8]" />
              )}
              <span>
                {uploadingFile
                  ? "Extracting document text..."
                  : "Upload PDF, DOCX, TXT, MD, or EML"}
              </span>
              <span className="text-xs font-normal text-slate-600">
                Max 5 MB file / 20,000 characters extracted
              </span>
            </label>
          </div>

          <form onSubmit={handleAnalyzeSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="intake-client-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Client Name (Optional)
                </label>
                <input
                  id="intake-client-name"
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Auto-detected if blank"
                  className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="intake-project-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Project Title (Optional)
                </label>
                <input
                  id="intake-project-title"
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="Auto-detected if blank"
                  className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="intake-currency"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Currency
                </label>
                <select
                  id="intake-currency"
                  value={currency}
                  onChange={(e) =>
                    setCurrency(e.target.value as CurrencyCode)
                  }
                  className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900"
                >
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="intake-sprint-weeks"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Sprint Weeks
                </label>
                <input
                  id="intake-sprint-weeks"
                  type="number"
                  min={1}
                  max={52}
                  value={sprintWeeks}
                  onChange={(e) =>
                    setSprintWeeks(
                      Math.max(1, Math.min(52, Number(e.target.value) || 1))
                    )
                  }
                  className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900 tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="intake-discount"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Discount %
                </label>
                <input
                  id="intake-discount"
                  type="number"
                  min={0}
                  max={60}
                  value={discountPercent}
                  onChange={(e) =>
                    setDiscountPercent(
                      Math.max(0, Math.min(60, Number(e.target.value) || 0))
                    )
                  }
                  className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-sm text-slate-900 tabular-nums"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                checked={includeBufferInPrice}
                onChange={(e) => setIncludeBufferInPrice(e.target.checked)}
                className="h-4 w-4 rounded border-slate-400 text-[#1d4ed8]"
              />
              <span>Include contingency risk buffer in client-quoted total</span>
            </label>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="intake-brief-text"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Client Brief Text
                </label>
                <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                  {briefText.length.toLocaleString()} / 20,000
                </span>
              </div>
              <textarea
                id="intake-brief-text"
                rows={9}
                maxLength={20000}
                value={briefText}
                onChange={(e) => setBriefText(e.target.value)}
                placeholder="Paste raw client email, Notion notes, or upload a file above..."
                className="mt-1 w-full rounded-lg border bg-white p-3 text-sm text-slate-900"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                <WarningCircle size={16} className="mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {noticeMsg && (
              <div
                role="status"
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900"
              >
                {noticeMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={analyzing || uploadingFile}
              className="no-wrap-control inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1d4ed8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1e40af] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {analyzing && <SpinnerGap size={16} className="animate-spin" />}
              <span>
                {analyzing ? "Analyzing Brief..." : "Analyze Brief & Generate WBS"}
              </span>
            </button>
          </form>
        </section>

        {/* Right Pane: Structured WBS, Margin Guardrail, Ambiguities & Clarification Email */}
        <section className="min-w-0 space-y-6 lg:col-span-7">
          {!activeProposal ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-800">
                No scoped proposal selected yet.
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Upload a brief or pick a preset on the left to generate a role-based WBS.
              </p>
            </div>
          ) : (
            <>
              {/* Summary & Guardrail Bar */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {activeProposal.projectTitle}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {activeProposal.clientName} &bull; Engine:{" "}
                      {activeProposal.analysisProvider}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ProposalStatusBadge status={activeProposal.status} />
                    <Link
                      href="/proposals"
                      className="no-wrap-control rounded-lg bg-[#1d4ed8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e40af]"
                    >
                      Open SOW & Milestones
                    </Link>
                  </div>
                </div>

                {/* Live commercial controls for active proposal */}
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-4">
                  <div>
                    <div className="text-xs font-medium text-slate-600">
                      Buffered Effort
                    </div>
                    <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                      {activeProposal.totals.bufferedHours}h
                    </div>
                    <div className="text-[11px] text-slate-600 tabular-nums">
                      {activeProposal.totals.baseHours}h base +{" "}
                      {activeProposal.totals.bufferHours}h risk
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-600">
                      Quoted Investment
                    </div>
                    <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                      {formatMoney(
                        activeProposal.totals.quotedRevenue,
                        activeProposal.currency
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 tabular-nums">
                      Discount: {activeProposal.discountPercent}%
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-600">
                      Risk-Adjusted Margin
                    </div>
                    <div
                      className={`mt-1 text-lg font-bold tabular-nums ${
                        activeProposal.totals.marginVerdict ===
                        "NEEDS_PARTNER_APPROVAL"
                          ? "text-[#b91c1c]"
                          : "text-[#15803d]"
                      }`}
                    >
                      {activeProposal.totals.effectiveMarginPercent}%
                    </div>
                    <div className="text-[11px] text-slate-600 tabular-nums">
                      Base: {activeProposal.totals.baseMarginPercent}% &bull; Floor:{" "}
                      {activeProposal.totals.minMarginPercent}%
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-600">
                      Weekly Capacity
                    </div>
                    <div
                      className={`mt-1 text-sm font-bold tabular-nums ${
                        activeProposal.capacityCheck?.status ===
                        "CAPACITY_BOTTLENECK"
                          ? "text-[#c2410c]"
                          : "text-[#15803d]"
                      }`}
                    >
                      {activeProposal.capacityCheck?.status ===
                      "CAPACITY_BOTTLENECK"
                        ? (activeProposal.capacityCheck.roleBottlenecks?.length ?? 0) > 0 &&
                          activeProposal.capacityCheck.overageHoursPerWeek === 0
                          ? `Role Bottleneck (${activeProposal.capacityCheck.roleBottlenecks
                              .map((b) => b.role)
                              .join(", ")})`
                          : `Start Week ${activeProposal.capacityCheck.earliestStartWeek}`
                        : "Fits Week 1"}
                    </div>
                    <div className="text-[11px] text-slate-600 tabular-nums">
                      {(activeProposal.capacityCheck?.roleBottlenecks?.length ?? 0) > 0
                        ? activeProposal.capacityCheck!.roleBottlenecks
                            .map(
                              (b) =>
                                `${b.role} ${b.requiredWeeklyHours}h>${b.weeklyCapacityHours}h`
                            )
                            .join(", ")
                        : `Needs ${activeProposal.capacityCheck?.requiredWeeklyHours ?? 0}h / ${activeProposal.capacityCheck?.availableWeeklyHours ?? 0}h free`}
                    </div>
                  </div>
                </div>

                {/* Live Discount / Currency / Sprint adjustments */}
                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-200 pt-3 text-xs">
                  <label className="flex items-center gap-2 font-medium text-slate-700">
                    <span>Currency</span>
                    <select
                      value={activeProposal.currency}
                      onChange={(e) =>
                        updateProposalConfig(activeProposal.id, {
                          currency: e.target.value as CurrencyCode,
                        })
                      }
                      className="rounded border bg-white px-2 py-1 text-xs text-slate-900"
                    >
                      <option value="EUR">EUR</option>
                      <option value="USD">USD</option>
                    </select>
                  </label>

                  <label className="flex items-center gap-2 font-medium text-slate-700">
                    <span>Discount %</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={activeProposal.discountPercent}
                      onChange={(e) =>
                        updateProposalConfig(activeProposal.id, {
                          discountPercent: Math.max(
                            0,
                            Math.min(60, Number(e.target.value) || 0)
                          ),
                        })
                      }
                      className="w-16 rounded border bg-white px-2 py-1 text-xs text-slate-900 tabular-nums"
                    />
                  </label>

                  <label className="flex items-center gap-2 font-medium text-slate-700">
                    <span>Sprint Weeks</span>
                    <input
                      type="number"
                      min={1}
                      max={52}
                      value={activeProposal.sprintWeeks}
                      onChange={(e) =>
                        updateProposalConfig(activeProposal.id, {
                          sprintWeeks: Math.max(
                            1,
                            Math.min(52, Number(e.target.value) || 1)
                          ),
                        })
                      }
                      className="w-16 rounded border bg-white px-2 py-1 text-xs text-slate-900 tabular-nums"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={activeProposal.includeBufferInPrice}
                      onChange={(e) =>
                        updateProposalConfig(activeProposal.id, {
                          includeBufferInPrice: e.target.checked,
                        })
                      }
                    />
                    <span>Bill risk buffer</span>
                  </label>
                </div>

                {activeProposal.totals.marginVerdict ===
                  "NEEDS_PARTNER_APPROVAL" && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
                  >
                    <ShieldWarning size={16} className="mt-0.5 shrink-0" />
                    <span>
                      Gross margin ({activeProposal.totals.effectiveMarginPercent}%)
                      is below the {activeProposal.totals.minMarginPercent}% guardrail.
                      Auto-send is blocked until rates/discount are adjusted or a Managing Partner approves on the Proposals page.
                    </span>
                  </div>
                )}
              </div>

              {/* Editable Role-by-Role WBS Matrix */}
              <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Work Breakdown Structure (Hours by Role)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddPackage((v) => !v)}
                    className="no-wrap-control inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>{showAddPackage ? "Cancel Row" : "Add Deliverable"}</span>
                  </button>
                </div>

                {showAddPackage && (
                  <div className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <label htmlFor="new-wp-title" className="sr-only">
                        Deliverable Title
                      </label>
                      <input
                        id="new-wp-title"
                        type="text"
                        value={newPkgTitle}
                        onChange={(e) => setNewPkgTitle(e.target.value)}
                        placeholder="Custom deliverable title"
                        className="w-full rounded border bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="new-wp-module" className="sr-only">
                        Module Name
                      </label>
                      <input
                        id="new-wp-module"
                        type="text"
                        value={newPkgModule}
                        onChange={(e) => setNewPkgModule(e.target.value)}
                        placeholder="Module"
                        className="w-full rounded border bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:col-span-4">
                      {ROLE_CODES.map((role) => (
                        <label
                          key={role}
                          className="flex items-center gap-1 text-[11px] font-medium text-slate-700"
                        >
                          <span>{role}</span>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            value={newPkgHours[role]}
                            onChange={(e) =>
                              setNewPkgHours((prev) => ({
                                ...prev,
                                [role]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            className="w-11 rounded border bg-white px-1 py-1 text-center font-mono text-xs tabular-nums"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!newPkgTitle.trim()) return;
                          addWorkPackage(activeProposal.id, {
                            title: newPkgTitle.trim(),
                            module: newPkgModule.trim() || "Custom Scope",
                            description: "Added manually during scoping review.",
                            hours: { ...newPkgHours },
                            rationale: "Manual Solutions Lead adjustment.",
                          });
                          setNewPkgTitle("");
                          setShowAddPackage(false);
                        }}
                        className="no-wrap-control w-full cursor-pointer rounded bg-[#1d4ed8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e40af]"
                      >
                        Add Row
                      </button>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                        <th className="px-4 py-2.5">Deliverable</th>
                        {ROLE_CODES.map((role) => (
                          <th key={role} className="px-2 py-2.5 text-center">
                            {role}
                          </th>
                        ))}
                        <th className="px-3 py-2.5 text-right">Row Total</th>
                        <th className="px-3 py-2.5 text-right">
                          <span className="sr-only">Delete row</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeProposal.workPackages.map((wp) => {
                        const rowTotal =
                          wp.hours.FE +
                          wp.hours.BE +
                          wp.hours.AI +
                          wp.hours.QA +
                          wp.hours.PM;
                        return (
                          <tr key={wp.id}>
                            <td className="px-4 py-2.5">
                              <div className="font-semibold text-slate-900">
                                {wp.title}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {wp.module}
                              </div>
                            </td>
                            {ROLE_CODES.map((role) => (
                              <td key={role} className="px-1.5 py-2 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={2000}
                                  aria-label={`${wp.title} ${role} hours`}
                                  value={wp.hours[role]}
                                  onChange={(e) =>
                                    handleRoleHourChange(
                                      wp.id,
                                      role,
                                      e.target.value
                                    )
                                  }
                                  className="w-14 rounded border bg-white px-1.5 py-1 text-center font-mono text-xs text-slate-900 tabular-nums"
                                />
                              </td>
                            ))}
                            <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {rowTotal}h
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                disabled={activeProposal.workPackages.length <= 1}
                                onClick={() =>
                                  removeWorkPackage(activeProposal.id, wp.id)
                                }
                                aria-label={`Remove deliverable ${wp.title}`}
                                className="cursor-pointer rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                <Trash size={14} aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Ambiguity & Scope Creep Flags with One-Click SOW Exclusion Injection */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Ambiguity & Scope-Creep Risk Flags ({activeProposal.ambiguities.length})
                  </h3>
                  <span className="text-xs text-slate-600 tabular-nums">
                    Contingency Applied: +
                    {Math.round(activeProposal.totals.contingencyRate * 100)}% (max 25%)
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  {activeProposal.ambiguities.map((flag) => {
                    const insertedAsm = activeProposal.assumptions.find(
                      (a) =>
                        a.sourceFlagId === flag.id ||
                        a.clause === flag.suggestedClause
                    );
                    return (
                      <div
                        key={flag.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {flag.title}
                          </span>
                          <SeverityBadge severity={flag.severity} />
                        </div>
                        <p className="mt-1.5 rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                          &ldquo;{flag.evidenceQuote}&rdquo;
                        </p>
                        <p className="mt-2 text-xs text-slate-700">
                          {flag.riskExplanation}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
                          <span className="text-[11px] text-slate-600">
                            Clause: {flag.suggestedClause}
                          </span>
                          {insertedAsm ? (
                            <button
                              type="button"
                              onClick={() =>
                                removeAssumptionClause(
                                  activeProposal.id,
                                  insertedAsm.id
                                )
                              }
                              className="no-wrap-control inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              <Check size={14} aria-hidden="true" />
                              <span>
                                Inserted in SOW
                                <span className="sr-only">
                                  {" "}
                                  for {flag.title}
                                </span>
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                insertAssumptionClause(activeProposal.id, flag)
                              }
                              className="no-wrap-control inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#1d4ed8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1d4ed8] hover:bg-blue-50"
                            >
                              <PlusCircle size={14} aria-hidden="true" />
                              <span>
                                Insert Clarification Clause
                                <span className="sr-only">
                                  {" "}
                                  for {flag.title}
                                </span>
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Client Clarification Email Draft */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Client Clarification Email Draft
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="no-wrap-control inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {copiedEmail ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedEmail ? "Copied" : "Copy Draft"}</span>
                  </button>
                </div>

                <label htmlFor="clarification-email-draft" className="sr-only">
                  Clarification Email Draft
                </label>
                <textarea
                  id="clarification-email-draft"
                  rows={8}
                  value={activeProposal.clarificationEmail}
                  onChange={(e) =>
                    updateProposalConfig(activeProposal.id, {
                      clarificationEmail: e.target.value,
                    })
                  }
                  className="mt-3 w-full rounded-lg border bg-white p-3 font-mono text-xs text-slate-800"
                />

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label htmlFor="client-recipient-email" className="sr-only">
                    Client Recipient Email
                  </label>
                  <input
                    id="client-recipient-email"
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="stakeholder@client-company.com"
                    className="min-w-[220px] flex-1 rounded-lg border bg-white px-3 py-2 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      requestClientClarifications(
                        activeProposal.id,
                        recipientEmail
                      );
                      setNoticeMsg(
                        "Clarification email queued in Outbox and proposal marked Clarification Sent."
                      );
                    }}
                    className="no-wrap-control inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#c2410c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9a3412]"
                  >
                    <PaperPlaneTilt size={14} />
                    <span>Request Client Clarification</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
