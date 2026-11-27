"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { APARTMENT_STATUSES, apartmentSchema, type ApartmentInput } from "@/lib/validation/schemas";
import { createApartment, updateApartment } from "@/server/properties";

type Apartment = ApartmentInput & { id: string };

export function ApartmentDialog({ propertyId, apartment, trigger, open: controlled, onOpenChange }: {
  propertyId: string; apartment?: Apartment; trigger?: React.ReactNode; open?: boolean; onOpenChange?: (o: boolean) => void;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlled ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>{open && <ApartmentForm propertyId={propertyId} apartment={apartment} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function ApartmentForm({ propertyId, apartment, onDone }: { propertyId: string; apartment?: Apartment; onDone: () => void }) {
  const { t } = useI18n();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: apartmentSchema,
    defaultValues: {
      property_id: propertyId,
      unit_number: apartment?.unit_number ?? "",
      floor: (apartment?.floor ?? "") as never,
      area_sqm: (apartment?.area_sqm ?? "") as never,
      rooms: (apartment?.rooms ?? "") as never,
      monthly_rent: (apartment?.monthly_rent ?? "") as never,
      operating_costs: (apartment?.operating_costs ?? "") as never,
      status: apartment?.status ?? "vacant",
      notes: apartment?.notes ?? "",
    },
    submit: (v) => (apartment ? updateApartment({ ...v, id: apartment.id }) : createApartment(v)),
    successMessage: apartment ? t.apartments.updated : t.apartments.created,
    onSuccess: onDone,
  });
  const r = form.register;
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader><DialogTitle>{apartment ? t.apartments.edit : t.apartments.new}</DialogTitle></DialogHeader>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t.apartments.unitNumber} error={errors.unit_number?.message}>
          <Input {...r("unit_number")} placeholder="Top 4" aria-invalid={!!errors.unit_number} />
        </Field>
        <Field label={t.apartments.floor} optional={t.common.optional} error={errors.floor?.message}>
          <Input type="number" {...r("floor")} />
        </Field>
        <Field label={t.apartments.area} optional={t.common.optional} error={errors.area_sqm?.message}>
          <Input type="number" step="0.01" {...r("area_sqm")} />
        </Field>
        <Field label={t.apartments.rooms} optional={t.common.optional} error={errors.rooms?.message}>
          <Input type="number" step="0.5" {...r("rooms")} />
        </Field>
        <Field label={t.apartments.rent} error={errors.monthly_rent?.message}>
          <Input type="number" step="0.01" min={0} {...r("monthly_rent")} placeholder="850.00" aria-invalid={!!errors.monthly_rent} />
        </Field>
        <Field label={t.apartments.operatingCosts} error={errors.operating_costs?.message}>
          <Input type="number" step="0.01" min={0} {...r("operating_costs")} placeholder="180.00" />
        </Field>
        <Field label={t.apartments.status} className="col-span-2">
          <Select {...r("status")}>
            {APARTMENT_STATUSES.map((s) => <option key={s} value={s}>{t.apartments.statuses[s]}</option>)}
          </Select>
        </Field>
        <Field label={t.common.notes} optional={t.common.optional} className="col-span-2">
          <Textarea rows={2} {...r("notes")} />
        </Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}
