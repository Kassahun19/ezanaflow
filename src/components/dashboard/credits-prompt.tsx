import { Link } from "@tanstack/react-router";
import { ArrowRight, Crown, Sparkles, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FREE_MODELS,
  PAID_MODELS,
  findModel,
  modelLabel,
  type ConnectedModelId,
} from "@/lib/agent-models";
import { formatCount } from "@/lib/plans";
import {
  CREDITS_CHANGED_EVENT,
  CREDITS_EXHAUSTED_EVENT,
  clearUpstreamExhaustedFlag,
  loadFreeCreditsState,
  type FreeCreditsState,
} from "@/lib/studio-store";

export const SWITCH_MODEL_EVENT = "ezanaflow:switch-model";

export function CreditsPrompt({
  planId = "free",
  planName = "Free",
  onSelectModel,
  showBanner = true,
}: {
  planId?: string;
  planName?: string;
  onSelectModel?: (modelId: ConnectedModelId) => void;
  showBanner?: boolean;
}) {
  const [credits, setCredits] = useState<FreeCreditsState>(() => loadFreeCreditsState());
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");

  useEffect(() => {
    setCredits(loadFreeCreditsState());

    const onChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<FreeCreditsState>).detail;
      setCredits(detail ?? loadFreeCreditsState());
    };

    const onExhausted = (ev: Event) => {
      const detail = (ev as CustomEvent<{ reason?: string; modelId?: string }>).detail;
      setCredits(loadFreeCreditsState());
      setReason(
        detail?.reason ||
          "Your workspace free AI credits or rate limits were reached. Switch to another Free or Paid model, or upgrade your plan.",
      );
      setOpen(true);
    };

    window.addEventListener(CREDITS_CHANGED_EVENT, onChanged);
    window.addEventListener(CREDITS_EXHAUSTED_EVENT, onExhausted);
    return () => {
      window.removeEventListener(CREDITS_CHANGED_EVENT, onChanged);
      window.removeEventListener(CREDITS_EXHAUSTED_EVENT, onExhausted);
    };
  }, []);

  const isFreePlan = planId === "free";
  const quotaReached = isFreePlan && credits.used >= credits.limit;
  const needsAttention = quotaReached || credits.upstreamExhausted;
  const activeModel = credits.lastModelId ? findModel(credits.lastModelId) : undefined;

  function dismiss() {
    clearUpstreamExhaustedFlag();
    setOpen(false);
  }

  function handlePickModel(modelId: ConnectedModelId) {
    if (onSelectModel) {
      onSelectModel(modelId);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(SWITCH_MODEL_EVENT, { detail: modelId }));
    }
    toast.success(`Switched model to ${modelLabel(modelId)}.`);
    dismiss();
  }

  return (
    <>
      {showBanner && needsAttention ? (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-warning/40 bg-warning/10 px-5 py-4"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Zap className="size-4 shrink-0 text-warning" />
              {quotaReached
                ? `Daily free AI credits reached (${formatCount(credits.used)} / ${formatCount(credits.limit)})`
                : "Free model credits or rate limit reached"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {credits.lastErrorMessage ||
                `Your ${planName} workspace reached its free AI quota. Switch to a Paid or alternate Free model, or upgrade your plan.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen(true)}
              className="whitespace-nowrap shrink-0"
            >
              Choose Free / Paid Model
            </Button>
            <Button asChild size="sm" className="whitespace-nowrap shrink-0">
              <Link to="/pricing">
                Upgrade plan <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : dismiss())}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="size-5 text-primary" />
              Out of free credits — switch models or upgrade
            </DialogTitle>
            <DialogDescription>
              {reason ||
                credits.lastErrorMessage ||
                "Your workspace free AI allowance has been reached."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs">
              <span>
                Daily Free Credits ({planName} plan)
                {activeModel ? ` · Last: ${activeModel.family} ${activeModel.label}` : ""}
              </span>
              <span className="font-semibold tabular-nums">
                {formatCount(credits.used)} / {formatCount(credits.limit)}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="size-3.5 text-primary" /> Free AI Models
                </p>
                <div className="mt-2.5 grid gap-1.5">
                  {FREE_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handlePickModel(m.id)}
                      className="rounded-lg border border-border bg-card px-2.5 py-2 text-left text-xs transition-colors hover:border-primary hover:bg-accent"
                    >
                      <p className="font-medium text-foreground">
                        {m.family} · {m.label}
                      </p>
                      <p className="truncate text-[0.7rem] text-muted-foreground">{m.note}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Crown className="size-3.5 text-brand-violet" /> Paid AI Models
                </p>
                <div className="mt-2.5 max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {PAID_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handlePickModel(m.id)}
                      className="w-full rounded-lg border border-border bg-card px-2.5 py-2 text-left text-xs transition-colors hover:border-primary hover:bg-accent"
                    >
                      <p className="font-medium text-foreground">
                        {m.family} · {m.label}
                      </p>
                      <p className="truncate text-[0.7rem] text-muted-foreground">{m.note}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Upgrading to a paid workspace plan increases your daily AI and workflow quota.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={dismiss}>
              Dismiss
            </Button>
            <Button asChild variant="outline">
              <Link to="/contact" onClick={dismiss}>
                Request Paid Billing
              </Link>
            </Button>
            <Button asChild>
              <Link to="/pricing" onClick={dismiss}>
                View Paid Plans <ArrowRight className="size-4" />
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
