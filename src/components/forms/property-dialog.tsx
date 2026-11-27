"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { useServerForm } from "@/hooks/use-server-form";
import { COUNTRIES, PROPERTY_TYPES, propertySchema, type PropertyInput } from "@/lib/validation/schemas";
import { createProperty, updateProperty } from "@/server/properties";

type Property = PropertyInput & { id: string };

export function PropertyDialog({ property, trigger }: { property?: Property; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent wide>{open && <PropertyForm property={property} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}

function PropertyForm({ property, onDone }: { property?: Property; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { form, onSubmit, pending, errors } = useServerForm({
    schema: propertySchema,
    defaultValues: {
      name: property?.name ?? "",
      address: property?.address ?? "",
      city: property?.city ?? "",
      postal_code: property?.postal_code ?? "",
      country: property?.country ?? "AT",
      property_type: property?.property_type ?? "multi_family",
      planned_units: (property?.planned_units ?? "") as never,
      construction_year: (property?.construction_year ?? "") as never,
      notes: property?.notes ?? "",
    },
    submit: (v) => (property ? updateProperty({ ...v, id: property.id }) : createProperty(v)),
    successMessage: property ? t.properties.updated : t.properties.created,
    onSuccess: (data) => {
      onDone();
      const id = (data as { id?: string } | undefined)?.id;
      if (!property && id) router.push(`/properties/${id}`);
    },
  });
  const r = form.register;
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{property ? t.properties.edit : t.properties.new}</DialogTitle>
        <DialogDescription>{t.properties.subtitle}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.properties.name} error={errors.name?.message} className="sm:col-span-2">
          <Input {...r("name")} placeholder="z. B. Wohnhaus Gumpendorfer Straße" aria-invalid={!!errors.name} />
        </Field>
        <Field label={t.properties.address} error={errors.address?.message} className="sm:col-span-2">
          <Input {...r("address")} placeholder="Gumpendorfer Straße 42" aria-invalid={!!errors.address} />
        </Field>
        <Field label={t.properties.postalCode} error={errors.postal_code?.message}>
          <Input {...r("postal_code")} placeholder="1060" aria-invalid={!!errors.postal_code} />
        </Field>
        <Field label={t.properties.city} error={errors.city?.message}>
          <Input {...r("city")} placeholder="Wien" aria-invalid={!!errors.city} />
        </Field>
        <Field label={t.properties.country}>
          <Select {...r("country")}>
            {COUNTRIES.map((c) => <option key={c} value={c}>{t.properties.countries[c]}</option>)}
          </Select>
        </Field>
        <Field label={t.properties.type}>
          <Select {...r("property_type")}>
            {PROPERTY_TYPES.map((c) => <option key={c} value={c}>{t.properties.types[c]}</option>)}
          </Select>
        </Field>
        <Field label={t.properties.plannedUnits} optional={t.common.optional} error={errors.planned_units?.message}>
          <Input type="number" min={0} {...r("planned_units")} />
        </Field>
        <Field label={t.properties.constructionYear} optional={t.common.optional} error={errors.construction_year?.message}>
          <Input type="number" min={1000} max={2100} {...r("construction_year")} placeholder="1965" />
        </Field>
        <Field label={t.properties.notes} optional={t.common.optional} className="sm:col-span-2">
          <Textarea rows={3} {...r("notes")} />
        </Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>{t.common.cancel}</Button>
        <Button type="submit" loading={pending}>{pending ? t.common.saving : t.common.save}</Button>
      </DialogFooter>
    </form>
  );
}
