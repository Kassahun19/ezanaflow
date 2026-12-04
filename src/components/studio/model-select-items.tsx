import { SelectGroup, SelectItem, SelectLabel, SelectSeparator } from "@/components/ui/select";
import { FREE_MODELS, PAID_MODELS } from "@/lib/agent-models";

export function ModelSelectItems() {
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
