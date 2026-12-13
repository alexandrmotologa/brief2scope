import { NextResponse } from "next/server";
import { hasServerAICredentials } from "@/lib/ai/request-config";

export async function GET() {
  const supabaseConfigured = Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_API_KEY?.trim() &&
      process.env.BRIEF2SCOPE_SERVER_DB_SECRET?.trim()
  );

  return NextResponse.json({
    ok: true,
    service: "brief2scope",
    persistenceMode: supabaseConfigured ? "supabase" : "local",
    serverAiConfigured: hasServerAICredentials(),
    timestamp: new Date().toISOString(),
  });
}
