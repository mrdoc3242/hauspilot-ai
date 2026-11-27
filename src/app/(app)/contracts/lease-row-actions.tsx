"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarX2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ConfirmDelete } from "@/components/app/confirm-delete";
import { LeaseDialog, type ApartmentOption, type LeaseRecord, type TenantOption } from "@/components/forms/lease-dialog";
import { useI18n } from "@/i18n/client";
import { deleteLease, terminateLease } from "@/server/leases";
import { isoDate } from "@/lib/utils";

export function LeaseRowActions({ lease, apartments, tenants }: { lease: LeaseRecord; apartments: ApartmentOption[]; tenants: TenantOption[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const [endDate, setEndDate] = useState(lease.end_date ?? isoDate());
  const [pending, start] = useTransition();
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={t.common.actions}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog("edit")}><Pencil /> {t.common.edit}</DropdownMenuItem>
          {lease.status === "active" && <DropdownMenuItem onSelect={() => setTerminateOpen(true)}><CalendarX2 /> {t.contracts.terminate}</DropdownMenuItem>}
          <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}><Trash2 /> {t.common.delete}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <LeaseDialog lease={lease} apartments={apartments} tenants={tenants} open={dialog === "edit"} onOpenChange={(o) => setDialog(o ? "edit" : null)} />
      <ConfirmDelete successMessage={t.contracts.deleted} onConfirm={() => deleteLease({ id: lease.id })} open={dialog === "delete"} onOpenChange={(o) => setDialog(o ? "delete" : null)} />
      <Dialog open={terminateOpen} onOpenChange={setTerminateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t.contracts.terminate}</DialogTitle></DialogHeader>
          <Field label={t.contracts.end}><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTerminateOpen(false)}>{t.common.cancel}</Button>
            <Button loading={pending} onClick={() => start(async () => {
              const res = await terminateLease({ id: lease.id, end_date: endDate });
              if (res.ok) { toast.success(t.contracts.updated); setTerminateOpen(false); router.refresh(); } else toast.error(res.error);
            })}>{t.common.confirm}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
