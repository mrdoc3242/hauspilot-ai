"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp, UploadCloud } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { useI18n } from "@/i18n/client";
import { DOCUMENT_CATEGORIES } from "@/lib/validation/schemas";
import { uploadDocument } from "@/server/documents";
import { cn } from "@/lib/utils";

type Links = { property_id?: string; apartment_id?: string; tenant_id?: string; lease_id?: string; maintenance_request_id?: string };
type Option = { id: string; label: string };

export function DocumentUploadDialog({
  trigger, defaultCategory = "other", links = {}, properties, tenants, onUploaded, accept,
}: {
  trigger: React.ReactNode;
  defaultCategory?: (typeof DOCUMENT_CATEGORIES)[number];
  links?: Links;
  properties?: Option[];
  tenants?: Option[];
  onUploaded?: (doc: { id: string; path: string }) => void;
  accept?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return toast.error(t.documents.tooLarge);
    setFile(f);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setFile(null); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-5"
          action={(fd) => {
            if (!file) return;
            fd.set("file", file);
            for (const [k, v] of Object.entries(links)) if (v && !fd.get(k)) fd.set(k, v);
            start(async () => {
              const res = await uploadDocument(fd);
              if (res.ok) {
                toast.success(t.documents.uploaded);
                setOpen(false);
                setFile(null);
                router.refresh();
                if (res.data) onUploaded?.(res.data);
              } else toast.error(res.error);
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>{t.documents.upload}</DialogTitle>
            <DialogDescription>{t.documents.fileHint}</DialogDescription>
          </DialogHeader>
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition",
              drag ? "border-brand bg-brand-soft" : "hover:border-foreground/30 hover:bg-subtle",
            )}
          >
            {file ? <FileUp className="mb-2 size-6 text-brand" /> : <UploadCloud className="mb-2 size-6 text-muted-foreground" />}
            <p className="text-sm font-medium">{file ? file.name : t.common.dropFile}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : t.documents.fileHint}</p>
            <input ref={inputRef} type="file" className="hidden" accept={accept ?? "application/pdf,image/jpeg,image/png,image/webp"} onChange={(e) => pick(e.target.files?.[0])} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.documents.name} optional={t.common.optional} className="sm:col-span-2">
              <Input name="name" placeholder={file?.name} />
            </Field>
            <Field label={t.documents.category}>
              <Select name="category" defaultValue={defaultCategory}>
                {DOCUMENT_CATEGORIES.map((c) => <option key={c} value={c}>{t.documents.categories[c]}</option>)}
              </Select>
            </Field>
            {properties && !links.property_id && (
              <Field label={t.common.property} optional={t.common.optional}>
                <Select name="property_id" defaultValue="">
                  <option value="">—</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </Select>
              </Field>
            )}
            {tenants && !links.tenant_id && (
              <Field label={t.common.tenant} optional={t.common.optional}>
                <Select name="tenant_id" defaultValue="">
                  <option value="">—</option>
                  {tenants.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </Select>
              </Field>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" disabled={!file} loading={pending}>{pending ? t.common.uploading : t.common.upload}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
