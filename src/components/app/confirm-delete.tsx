"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/lib/actions";

export function ConfirmDelete({
  onConfirm,
  description,
  successMessage,
  trigger,
  onDone,
  open: controlled,
  onOpenChange,
}: {
  onConfirm: () => Promise<ActionResult<unknown>>;
  description?: string;
  successMessage?: string;
  trigger?: React.ReactNode;
  onDone?: () => void;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  const { t } = useI18n();
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlled ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  const [pending, start] = useTransition();
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {controlled === undefined && (
        <AlertDialogTrigger asChild>
          {trigger ?? (
            <Button variant="ghost" size="icon-sm" aria-label={t.common.delete}>
              <Trash2 className="text-muted-foreground" />
            </Button>
          )}
        </AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.common.confirmDeleteTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {description ? `${description} ` : ""}
            {t.common.confirmDeleteBody}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t.common.cancel}</AlertDialogCancel>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() =>
              start(async () => {
                const res = await onConfirm();
                if (res.ok) {
                  toast.success(successMessage ?? t.common.deleted);
                  setOpen(false);
                  onDone?.();
                } else toast.error(res.error);
              })
            }
          >
            {pending ? t.common.deleting : t.common.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
