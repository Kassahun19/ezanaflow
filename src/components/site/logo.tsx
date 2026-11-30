import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <defs>
        <linearGradient id="ezana-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3156D9" />
          <stop offset="1" stopColor="#7655E8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#ezana-mark)" />
      <path d="M20 20h20M20 32h12M20 44h20" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="44" cy="20" r="4.5" fill="#fff" />
      <circle cx="36" cy="32" r="4.5" fill="#fff" />
      <circle cx="44" cy="44" r="4.5" fill="#fff" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-display text-lg font-semibold tracking-tight">
        Ezana<span className="text-primary">Flow</span>
      </span>
    </span>
  );
}
