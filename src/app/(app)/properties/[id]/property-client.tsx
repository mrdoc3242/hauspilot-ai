"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, MoreHorizontal, Pencil, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PropertyDialog } from "@/components/forms/property-dialog";
import { ApartmentDialog } from "@/components/forms/apartment-dialog";
import { LeaseDialog, type ApartmentOption, type TenantOption } from "@/components/forms/lease-dialog";
import { ConfirmDelete } from "@/components/app/confirm-delete";
import { useI18n } from "@/i18n/client";
import { deleteApartment, deleteProperty, uploadPropertyImage } from "@/server/properties";
import type { ApartmentInput, PropertyInput } from "@/lib/validation/schemas";

export function PropertyActions({ property }: { property: PropertyInput & { id: string } }) {
  const { t } = useI18n();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, start] = useTransition();
  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const fd = new FormData();
          fd.set("id", property.id);
          fd.set("file", file);
          start(async () => {
            const res = await uploadPropertyImage(fd);
            if (res.ok) { toast.success(t.common.saved); router.refresh(); } else toast.error(res.error);
            e.target.value = "";
          });
        }}
      />
      <Button variant="outline" onClick={() => fileRef.current?.click()} loading={uploading}>
        <ImagePlus /> <span className="hidden sm:inline">{t.properties.uploadImage}</span>
      </Button>
      <PropertyDialog property={property} trigger={<Button variant="outline"><Pencil /> {t.common.edit}</Button>} />
      <ConfirmDelete
        description={t.properties.deleteWarning}
        successMessage={t.properties.deleted}
        onConfirm={() => deleteProperty({ id: property.id })}
        onDone={() => router.push("/properties")}
        trigger={<Button variant="outline" size="icon" aria-label={t.common.delete}><Trash2 className="text-destructive" /></Button>}
      />
    </>
  );
}

export function ApartmentRowActions({
  apartment, propertyId, hasTenant, apartments, tenants,
}: {
  apartment: ApartmentInput & { id: string };
  propertyId: string;
  hasTenant: boolean;
  apartments: ApartmentOption[];
  tenants: TenantOption[];
}) {
  const { t } = useI18n();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  return (
    <div className="flex items-center justify-end gap-1">
      {!hasTenant && (
        <LeaseDialog
          apartments={apartments}
          tenants={tenants}
          defaults={{ apartment_id: apartment.id, monthly_rent: Number(apartment.monthly_rent), operating_costs: Number(apartment.operating_costs) }}
          trigger={<Button variant="ghost" size="sm" className="text-brand"><UserPlus /> {t.apartments.assignTenant}</Button>}
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={t.common.actions}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog("edit")}><Pencil /> {t.common.edit}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}><Trash2 /> {t.common.delete}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ApartmentDialog propertyId={propertyId} apartment={apartment} open={dialog === "edit"} onOpenChange={(o) => setDialog(o ? "edit" : null)} />
      <ConfirmDelete
        successMessage={t.apartments.deleted}
        onConfirm={() => deleteApartment({ id: apartment.id })}
        open={dialog === "delete"}
        onOpenChange={(o) => setDialog(o ? "delete" : null)}
      />
    </div>
  );
}
