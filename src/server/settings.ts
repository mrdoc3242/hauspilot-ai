"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { action, must } from "@/lib/actions";
import { COUNTRIES, optEmail, optText, reqText } from "@/lib/validation/schemas";
import { LOCALE_COOKIE, SUPPORTED_LOCALES } from "@/i18n";

export const updateProfile = action(
  z.object({ full_name: reqText(200), phone: optText(50), locale: z.enum(SUPPORTED_LOCALES) }),
  async (input, { supabase, user, t }) => {
    must(await supabase.from("profiles").update(input).eq("id", user.id).select("id").single());
    (await cookies()).set(LOCALE_COOKIE, input.locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    revalidatePath("/", "layout");
    return { ok: true, message: t.settings.updated };
  },
);

export const updateOrganization = action(
  z.object({ name: reqText(200), country: z.enum(COUNTRIES), sender_email: optEmail }),
  async (input, { supabase, orgId, role, t }) => {
    if (role === "member") return { ok: false, error: t.settings.adminOnly };
    must(await supabase.from("organizations").update(input).eq("id", orgId).select("id").single());
    revalidatePath("/", "layout");
    return { ok: true, message: t.settings.updated };
  },
);
