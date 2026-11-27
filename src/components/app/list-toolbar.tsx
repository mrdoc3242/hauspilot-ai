"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** URL-driven search + filter controls (server components read searchParams). */
export function ListToolbar({
  placeholder,
  filters = [],
  children,
  className,
}: {
  placeholder?: string;
  filters?: { name: string; label: string; options: { value: string; label: string }[] }[];
  children?: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  useEffect(() => {
    if ((sp.get("q") ?? "") === q) return;
    const id = setTimeout(() => setParam("q", q.trim()), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className={cn("mb-4 flex flex-col gap-2 sm:flex-row sm:items-center", className)}>
      {placeholder && (
        <div className="relative w-full sm:max-w-xs">
          {pending ? (
            <Loader2 className="absolute left-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : (
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          )}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={placeholder}
            className="h-9 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm shadow-[0_1px_2px_rgb(16_24_40/0.03)] outline-none focus:border-ring/60 focus:ring-[3px] focus:ring-ring/15"
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <select
            key={f.name}
            value={sp.get(f.name) ?? ""}
            onChange={(e) => setParam(f.name, e.target.value)}
            aria-label={f.label}
            className="h-9 rounded-lg border border-input bg-card px-3 pr-8 text-sm shadow-[0_1px_2px_rgb(16_24_40/0.03)] outline-none focus:ring-[3px] focus:ring-ring/15"
          >
            <option value="">{f.label}</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
      </div>
      {children && <div className="flex items-center gap-2 sm:ml-auto">{children}</div>}
    </div>
  );
}
