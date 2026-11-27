"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { Download, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { getDocumentUrl } from "@/server/documents";

export function DocumentOpenButtons({ id }: { id: string }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const open = (download: boolean) =>
    start(async () => {
      const res = await getDocumentUrl({ id, download });
      if (res.ok && res.data) window.open(res.data.url, "_blank", "noopener");
      else if (!res.ok) toast.error(res.error);
    });
  return (
    <div className="flex items-center gap-0.5">
      <Button variant="ghost" size="icon-sm" onClick={() => open(false)} disabled={pending} aria-label={t.documents.preview}><Eye className="text-muted-foreground" /></Button>
      <Button variant="ghost" size="icon-sm" onClick={() => open(true)} disabled={pending} aria-label={t.common.download}><Download className="text-muted-foreground" /></Button>
    </div>
  );
}
