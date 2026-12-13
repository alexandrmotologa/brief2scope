"use client";

import React, { useEffect, useState } from "react";
import { ArrowCounterClockwise, Key, LinkSimple, X } from "@phosphor-icons/react";
import type { ByokConfig } from "@/lib/storage/local-store";
import { useWorkspace } from "@/lib/storage/store";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { byok, setByok, resetWorkspace } = useWorkspace();
  const [draft, setDraft] = useState<ByokConfig>(byok);
  const [notice, setNotice] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setByok(draft);
    setNotice("Settings saved for this browser session.");
  };

  const handleReset = () => {
    resetWorkspace();
    setNotice("Workspace restored to initial studio records.");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-300 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2
            id="settings-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            Workspace & AI Extraction Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="no-wrap-control inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="settings-ai-provider"
              className="block text-sm font-medium text-slate-800"
            >
              Extraction Engine Mode
            </label>
            <select
              id="settings-ai-provider"
              value={draft.provider}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  provider: e.target.value as ByokConfig["provider"],
                })
              }
              className="mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="auto">Automatic (Server Key or Deterministic Fallback)</option>
              <option value="gemini">Google Gemini 2.5 Flash (BYOK)</option>
              <option value="openai">OpenAI GPT-4o Mini (BYOK)</option>
              <option value="anthropic">Anthropic Claude Haiku (BYOK)</option>
              <option value="deterministic">Deterministic Heuristic Engine Only</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-api-key"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-800"
            >
              <Key size={15} aria-hidden="true" />
              <span>Optional BYOK API Key (Browser-Only)</span>
            </label>
            <input
              id="settings-api-key"
              type="password"
              value={draft.apiKey}
              onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
              placeholder="Paste key or leave blank for deterministic fallback"
              className="mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="settings-webhook-url"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-800"
            >
              <LinkSimple size={15} aria-hidden="true" />
              <span>Default Kickoff Webhook URL (HTTPS only)</span>
            </label>
            <input
              id="settings-webhook-url"
              type="url"
              value={draft.webhookUrl}
              onChange={(e) =>
                setDraft({ ...draft, webhookUrl: e.target.value })
              }
              placeholder="https://hooks.slack.com/services/..."
              className="mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          {notice && (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
            >
              {notice}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleReset}
              className="no-wrap-control inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <ArrowCounterClockwise size={14} aria-hidden="true" />
              <span>Restore Sample Data</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="no-wrap-control cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="submit"
                className="no-wrap-control cursor-pointer rounded-lg bg-[#1d4ed8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e40af]"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
