import { createInitialWorkspaceState } from "@/lib/data/seed";
import {
  WorkspaceStateSchema,
  type WorkspaceState,
} from "@/lib/domain/types";

const WORKSPACE_STORAGE_KEY = "brief2scope.workspace.v1";
const BYOK_STORAGE_KEY = "brief2scope.byok.v1";

export interface ByokConfig {
  provider: "auto" | "gemini" | "openai" | "anthropic" | "deterministic";
  apiKey: string;
  webhookUrl: string;
}

export const DEFAULT_BYOK_CONFIG: ByokConfig = {
  provider: "auto",
  apiKey: "",
  webhookUrl: "",
};

function generateWorkspaceId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `b2s_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `b2s_${Math.random().toString(36).slice(2, 14)}`;
}

export function loadLocalWorkspace(): WorkspaceState {
  if (typeof window === "undefined") {
    return createInitialWorkspaceState();
  }
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialWorkspaceState(generateWorkspaceId());
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = WorkspaceStateSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      return parsed.data;
    }
  } catch {
    // Corrupted local cache falls back cleanly to initial state
  }
  const fresh = createInitialWorkspaceState(generateWorkspaceId());
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore quota errors
  }
  return fresh;
}

export function saveLocalWorkspace(state: WorkspaceState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function resetLocalWorkspace(): WorkspaceState {
  const fresh = createInitialWorkspaceState(generateWorkspaceId());
  saveLocalWorkspace(fresh);
  return fresh;
}

export function loadLocalByokConfig(): ByokConfig {
  if (typeof window === "undefined") return DEFAULT_BYOK_CONFIG;
  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return DEFAULT_BYOK_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ByokConfig>;
    return {
      provider:
        parsed.provider === "gemini" ||
        parsed.provider === "openai" ||
        parsed.provider === "anthropic" ||
        parsed.provider === "deterministic"
          ? parsed.provider
          : "auto",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      webhookUrl: typeof parsed.webhookUrl === "string" ? parsed.webhookUrl : "",
    };
  } catch {
    return DEFAULT_BYOK_CONFIG;
  }
}

export function saveLocalByokConfig(cfg: ByokConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore quota issues
  }
}
