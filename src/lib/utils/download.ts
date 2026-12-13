import type { ProposalRecord } from "@/lib/domain/types";

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  // Prevent CSV spreadsheet formula injection
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatMoney(amount: number, currency: "EUR" | "USD"): string {
  const symbol = currency === "EUR" ? "EUR " : "$";
  return `${symbol}${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildWbsCsv(proposal: ProposalRecord): string {
  const headers = [
    "Package ID",
    "Module",
    "Deliverable",
    "FE Hours",
    "BE Hours",
    "AI Hours",
    "QA Hours",
    "PM Hours",
    "Total Hours",
    "Notes",
  ];

  const rows = proposal.workPackages.map((wp) => {
    const rowTotal =
      wp.hours.FE + wp.hours.BE + wp.hours.AI + wp.hours.QA + wp.hours.PM;
    return [
      wp.id,
      wp.module,
      wp.title,
      wp.hours.FE,
      wp.hours.BE,
      wp.hours.AI,
      wp.hours.QA,
      wp.hours.PM,
      rowTotal,
      wp.rationale || wp.description,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  const summaryRow = [
    "SUMMARY",
    "All Modules",
    `Base + ${Math.round(proposal.totals.contingencyRate * 100)}% Buffer`,
    proposal.totals.roleBreakdown.find((r) => r.role === "FE")?.hours ?? 0,
    proposal.totals.roleBreakdown.find((r) => r.role === "BE")?.hours ?? 0,
    proposal.totals.roleBreakdown.find((r) => r.role === "AI")?.hours ?? 0,
    proposal.totals.roleBreakdown.find((r) => r.role === "QA")?.hours ?? 0,
    proposal.totals.roleBreakdown.find((r) => r.role === "PM")?.hours ?? 0,
    proposal.totals.bufferedHours,
    `Quoted: ${formatMoney(proposal.totals.quotedRevenue, proposal.currency)} | Margin: ${proposal.totals.effectiveMarginPercent}%`,
  ]
    .map(escapeCsvCell)
    .join(",");

  return [headers.map(escapeCsvCell).join(","), ...rows, summaryRow].join("\n");
}

export function buildSowMarkdown(proposal: ProposalRecord): string {
  const lines: string[] = [
    `# Statement of Work & Commercial Proposal`,
    ``,
    `- **Client:** ${proposal.clientName}`,
    `- **Project:** ${proposal.projectTitle}`,
    `- **Status:** ${proposal.status}`,
    `- **Currency:** ${proposal.currency}`,
    `- **Estimated Sprint Duration:** ${proposal.sprintWeeks} weeks`,
    ``,
    `## 1. Executive Summary`,
    proposal.summary || "Scoped delivery plan generated from client brief.",
    ``,
    `## 2. Work Breakdown Structure (WBS)`,
    `| Module | Deliverable | FE | BE | AI | QA | PM | Total |`,
    `| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |`,
  ];

  for (const wp of proposal.workPackages) {
    const total =
      wp.hours.FE + wp.hours.BE + wp.hours.AI + wp.hours.QA + wp.hours.PM;
    lines.push(
      `| ${wp.module} | ${wp.title} | ${wp.hours.FE}h | ${wp.hours.BE}h | ${wp.hours.AI}h | ${wp.hours.QA}h | ${wp.hours.PM}h | ${total}h |`
    );
  }

  lines.push(
    ``,
    `## 3. Commercial Totals & Risk Contingency`,
    `- **Base Effort:** ${proposal.totals.baseHours} hours`,
    `- **Risk Contingency Buffer:** +${Math.round(proposal.totals.contingencyRate * 100)}% (${proposal.totals.bufferHours} hours)`,
    `- **Buffered Effort:** ${proposal.totals.bufferedHours} hours`,
    `- **Discount Applied:** ${proposal.totals.discountPercent}%`,
    `- **Total Quoted Investment:** ${formatMoney(proposal.totals.quotedRevenue, proposal.currency)}`,
    `- **Effective Gross Margin:** ${proposal.totals.effectiveMarginPercent}% (Minimum Guardrail: ${proposal.totals.minMarginPercent}%)`,
    ``,
    `## 4. Payment Milestones`
  );

  for (const ms of proposal.milestones) {
    lines.push(
      `- **${ms.label} (${ms.percentage}%):** ${formatMoney(ms.amount, proposal.currency)} (${ms.dueTrigger})`
    );
  }

  lines.push(``, `## 5. Scope Assumptions & Protective Clauses`);
  if (proposal.assumptions.length === 0) {
    lines.push(`- Standard agency delivery assumptions apply.`);
  } else {
    for (const asm of proposal.assumptions) {
      lines.push(`- ${asm.clause}`);
    }
  }

  if (proposal.ambiguities.length > 0) {
    lines.push(``, `## 6. Open Client Ambiguities`);
    for (const flag of proposal.ambiguities) {
      lines.push(
        `- **[${flag.severity.toUpperCase()}] ${flag.title}:** ${flag.clarificationQuestion}`
      );
    }
  }

  return lines.join("\n");
}

export function buildSowPlainText(proposal: ProposalRecord): string {
  return buildSowMarkdown(proposal)
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*/g, "")
    .replace(/\|/g, "  ");
}

export function triggerBrowserDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
