import * as React from "react";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-20 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-[0_1px_2px_rgb(16_24_40/0.03)] outline-none transition-[color,box-shadow]",
        "placeholder:text-muted-foreground/70 focus-visible:border-ring/60 focus-visible:ring-[3px] focus-visible:ring-ring/15",
        "aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
export { Textarea };
