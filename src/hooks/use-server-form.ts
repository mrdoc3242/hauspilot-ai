"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type DefaultValues, type FieldValues, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import type { ActionResult } from "@/lib/actions";

/**
 * React Hook Form + Zod on the client, the same schema re-validated by the
 * server action. Server field errors are mapped back onto the form.
 */
export function useServerForm<S extends z.ZodType<FieldValues, FieldValues>, R = unknown>(opts: {
  schema: S;
  defaultValues: DefaultValues<z.input<S>>;
  submit: (values: z.input<S>) => Promise<ActionResult<R>>;
  successMessage?: string;
  onSuccess?: (data: R | undefined) => void;
  refresh?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<z.input<S>, unknown, z.output<S>>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(opts.schema as any) as any,
    defaultValues: opts.defaultValues,
  });

  const onSubmit = form.handleSubmit((_parsed, event) => {
    // Send the raw input values: the server re-parses with the same schema.
    const raw = form.getValues();
    void event;
    start(async () => {
      const res = await opts.submit(raw);
      if (res.ok) {
        if (opts.successMessage) toast.success(opts.successMessage);
        if (opts.refresh !== false) router.refresh();
        opts.onSuccess?.(res.data);
      } else {
        if (res.fieldErrors) {
          for (const [k, msg] of Object.entries(res.fieldErrors)) form.setError(k as Path<z.input<S>>, { message: msg });
        }
        toast.error(res.error);
      }
    });
  });

  return { form, onSubmit, pending, errors: form.formState.errors as Record<string, { message?: string } | undefined> };
}
