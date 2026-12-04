import { SelectGroup, SelectItem, SelectLabel, SelectSeparator } from "@/components/ui/select";
import { AGENT_MODELS, FREE_MODELS, PAID_MODELS, modelLabel } from "@/lib/agent-models";
import { AI_PROVIDER_DEFINITIONS, type AiProviderSlug } from "@/lib/credentials-registry";

export function ModelSelectItems({
  configuredProviders,
  dynamicModelsByProvider,
}: {
  configuredProviders?: Set<AiProviderSlug>;
  dynamicModelsByProvider?: Partial<Record<AiProviderSlug, string[]>>;
} = {}) {
  if (configuredProviders && configuredProviders.size > 0) {
    const groups = AI_PROVIDER_DEFINITIONS.filter((def) =>
      configuredProviders.has(def.slug as AiProviderSlug),
    ).map((def) => {
      const staticModels = AGENT_MODELS.filter((m) => m.provider === def.slug).map((m) => ({
        id: m.id,
        label: `${m.family} · ${m.label}${m.tier === "free" ? " (Free)" : ""}`,
      }));
      const dynamicIds = dynamicModelsByProvider?.[def.slug as AiProviderSlug] ?? [];
      const seen = new Set(staticModels.map((m) => m.id));
      const extraDynamic = dynamicIds
        .filter((id) => !seen.has(id))
        .slice(0, 12)
        .map((id) => ({
          id,
          label: modelLabel(id),
        }));
      return {
        provider: def,
        items: [...staticModels, ...extraDynamic],
      };
    });

    return (
      <>
        {groups.map((group, idx) => (
          <div key={group.provider.slug}>
            {idx > 0 ? <SelectSeparator /> : null}
            <SelectGroup>
              <SelectLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {group.provider.name}
              </SelectLabel>
              {group.items.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </div>
        ))}
      </>
    );
  }

  if (configuredProviders && configuredProviders.size === 0) {
    return (
      <SelectGroup>
        <SelectLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          No Configured AI Providers
        </SelectLabel>
        <SelectItem value="google/gemini-4-hydrogen" disabled>
          Configure a key in Settings → API Keys &amp; Secrets
        </SelectItem>
      </SelectGroup>
    );
  }

  return (
    <>
      <SelectGroup>
        <SelectLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Free Tier Models
        </SelectLabel>
        {FREE_MODELS.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.family} · {m.label}
          </SelectItem>
        ))}
      </SelectGroup>
      <SelectSeparator />
      <SelectGroup>
        <SelectLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Paid Tier Models
        </SelectLabel>
        {PAID_MODELS.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.family} · {m.label}
          </SelectItem>
        ))}
      </SelectGroup>
    </>
  );
}
