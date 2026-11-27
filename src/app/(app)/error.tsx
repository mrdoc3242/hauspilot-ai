"use client";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-red-50"><AlertTriangle className="size-5 text-red-600" /></div>
      <h2 className="text-lg font-semibold">Etwas ist schiefgelaufen</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">Die Seite konnte nicht geladen werden. {error.digest ? `(Ref: ${error.digest})` : ""}</p>
      <Button className="mt-5" variant="outline" onClick={reset}>Erneut versuchen</Button>
    </div>
  );
}
