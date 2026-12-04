import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, KeyRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { WorkspaceAiAvailability } from "@/lib/use-workspace-ai-config";

export function ProviderConfigNotice({ aiConfig }: { aiConfig: WorkspaceAiAvailability }) {
  if (!aiConfig.isWorkspaceScoped || aiConfig.isLoading) return null;

  const hasAny = aiConfig.configuredProviders.size > 0;
  if (hasAny && aiConfig.geminiConfigured) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {hasAny ? (
          <KeyRound className="mt-0.5 size-4 shrink-0 text-warning" />
        ) : (
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        )}
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            {!hasAny
              ? "No AI provider credentials are connected yet"
              : "Google Gemini is not configured for this workspace"}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {!hasAny
              ? "Add and test Google Gemini, OpenAI, Anthropic Claude, Groq, or OpenRouter in Settings → API Keys & Secrets before running AI generation."
              : "To use Free Google Gemini models, add and verify your Gemini API key in Settings → API Keys & Secrets → Google Gemini."}
          </p>
        </div>
      </div>
      <Button asChild size="sm" variant="outline" className="whitespace-nowrap shrink-0">
        <Link to="/dashboard/settings/api-keys">
          Settings → API Keys &amp; Secrets <ArrowRight className="size-3.5" />
        </Link>
      </Button>
    </div>
  );
}
