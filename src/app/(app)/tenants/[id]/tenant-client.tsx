"use client";
import { useRouter } from "next/navigation";
import { MessageSquare, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/app/confirm-delete";
import { TenantDialog } from "@/components/forms/tenant-dialog";
import { useI18n } from "@/i18n/client";
import { deleteTenant } from "@/server/tenants";

export function TenantActions({ tenant }: { tenant: { id: string; first_name: string; last_name: string; email: string | null; phone: string | null; notes: string | null } }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <>
      <Button variant="outline" asChild><Link href={`/messages?tenant=${tenant.id}`}><MessageSquare /> {t.tenants.sendMessage}</Link></Button>
      <TenantDialog tenant={tenant} apartments={[]} trigger={<Button variant="outline"><Pencil /> {t.common.edit}</Button>} />
      <ConfirmDelete
        description={t.tenants.deleteWarning}
        successMessage={t.tenants.deleted}
        onConfirm={() => deleteTenant({ id: tenant.id })}
        onDone={() => router.push("/tenants")}
        trigger={<Button variant="outline" size="icon" aria-label={t.common.delete}><Trash2 className="text-destructive" /></Button>}
      />
    </>
  );
}
