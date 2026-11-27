import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Native select styled like shadcn inputs — accessible and mobile-friendly. */
function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        data-slot="select"
        className={cn(
          "flex h-9 w-full appearance-none rounded-lg border border-input bg-card pl-3 pr-9 text-sm shadow-[0_1px_2px_rgb(16_24_40/0.03)] outline-none transition-[color,box-shadow]",
          "focus-visible:border-ring/60 focus-visible:ring-[3px] focus-visible:ring-ring/15 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
export { Select };
