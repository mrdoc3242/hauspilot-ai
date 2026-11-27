import { z } from "zod";

// ---------- primitives ----------
const emptyToNull = (v: unknown) => (v === "" || v === undefined ? null : v);

export const optText = (max = 2000) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable()).optional().transform((v) => v ?? null);

export const reqText = (max = 200, msg = "Pflichtfeld") => z.string().trim().min(1, msg).max(max);

export const money = z.coerce.number({ message: "Ungültiger Betrag" }).min(0, "Muss ≥ 0 sein").max(10_000_000);

export const optNumber = (min: number, max: number) =>
  z.preprocess(emptyToNull, z.coerce.number({ message: "Ungültige Zahl" }).min(min).max(max).nullable()).optional().transform((v) => v ?? null);

export const optInt = (min: number, max: number) =>
  z.preprocess(emptyToNull, z.coerce.number({ message: "Ungültige Zahl" }).int().min(min).max(max).nullable()).optional().transform((v) => v ?? null);

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ungültiges Datum");
export const optDate = z.preprocess(emptyToNull, isoDate.nullable()).optional().transform((v) => v ?? null);

export const uuid = z.string().uuid();
export const optUuid = z.preprocess(emptyToNull, z.string().uuid().nullable()).optional().transform((v) => v ?? null);

export const optEmail = z
  .preprocess(emptyToNull, z.string().trim().email("Ungültige E-Mail-Adresse").max(254).nullable())
  .optional()
  .transform((v) => v ?? null);

// ---------- enums (mirror DB check constraints) ----------
export const COUNTRIES = ["AT", "DE", "CH", "OTHER"] as const;
export const PROPERTY_TYPES = ["multi_family", "single_family", "condominium", "commercial", "mixed_use", "other"] as const;
export const APARTMENT_STATUSES = ["vacant", "occupied", "reserved", "renovation"] as const;
export const LEASE_STATUSES = ["draft", "active", "terminated", "expired"] as const;
export const PAYMENT_STATUSES = ["pending", "paid", "partially_paid", "overdue"] as const;
export const PAYMENT_METHODS = ["bank_transfer", "cash", "direct_debit", "other"] as const;
export const MAINTENANCE_STATUSES = ["new", "waiting_review", "assigned", "in_progress", "completed", "cancelled"] as const;
export const MAINTENANCE_PRIORITIES = ["low", "medium", "high", "emergency"] as const;
export const MAINTENANCE_CATEGORIES = [
  "plumbing", "electrical", "heating", "appliances", "structural", "windows_doors", "pest", "cleaning", "outdoor", "general",
] as const;
export const DOCUMENT_CATEGORIES = ["rental_agreement", "invoice", "maintenance", "property", "tenant", "other"] as const;
export const TASK_STATUSES = ["open", "in_progress", "done"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export const MESSAGE_CATEGORIES = ["general", "payment", "maintenance", "contract", "complaint", "move"] as const;

// ---------- entities ----------
export const propertySchema = z.object({
  name: reqText(200),
  address: reqText(300),
  city: reqText(120),
  postal_code: z.string().trim().min(3, "Ungültige PLZ").max(10),
  country: z.enum(COUNTRIES),
  property_type: z.enum(PROPERTY_TYPES),
  planned_units: optInt(0, 10000),
  construction_year: optInt(1000, 2100),
  notes: optText(5000),
});
export type PropertyInput = z.input<typeof propertySchema>;

export const apartmentSchema = z.object({
  property_id: uuid,
  unit_number: reqText(50),
  floor: optInt(-10, 200),
  area_sqm: optNumber(1, 100000),
  rooms: optNumber(0.5, 100),
  monthly_rent: money,
  operating_costs: money,
  status: z.enum(APARTMENT_STATUSES),
  notes: optText(5000),
});
export type ApartmentInput = z.input<typeof apartmentSchema>;

export const leaseFields = {
  apartment_id: uuid,
  start_date: isoDate,
  end_date: optDate,
  monthly_rent: money,
  operating_costs: money,
  deposit: money,
  payment_due_day: z.coerce.number().int().min(1).max(28),
};

export const tenantSchema = z
  .object({
    first_name: reqText(100),
    last_name: reqText(100),
    email: optEmail,
    phone: optText(50),
    notes: optText(5000),
    // optional lease assignment
    apartment_id: optUuid,
    start_date: optDate,
    end_date: optDate,
    monthly_rent: optNumber(0, 10_000_000),
    operating_costs: optNumber(0, 10_000_000),
    deposit: optNumber(0, 10_000_000),
    payment_due_day: optInt(1, 28),
  })
  .superRefine((v, ctx) => {
    if (v.apartment_id && !v.start_date) ctx.addIssue({ code: "custom", path: ["start_date"], message: "Mietbeginn erforderlich" });
    if (v.apartment_id && v.monthly_rent === null) ctx.addIssue({ code: "custom", path: ["monthly_rent"], message: "Miete erforderlich" });
    if (v.start_date && v.end_date && v.end_date < v.start_date)
      ctx.addIssue({ code: "custom", path: ["end_date"], message: "Ende vor Beginn" });
  });
export type TenantInput = z.input<typeof tenantSchema>;

export const leaseSchema = z
  .object({
    ...leaseFields,
    tenant_id: uuid,
    status: z.enum(LEASE_STATUSES),
    document_id: optUuid,
    important_clauses: z.array(z.string().trim().min(1).max(1000)).max(30).default([]),
    notes: optText(5000),
  })
  .refine((v) => !v.end_date || v.end_date >= v.start_date, { path: ["end_date"], message: "Ende vor Beginn" });
export type LeaseInput = z.input<typeof leaseSchema>;

export const contractorSchema = z.object({
  name: reqText(200),
  company: optText(200),
  trade: optText(100),
  email: optEmail,
  phone: optText(50),
  notes: optText(2000),
});
export type ContractorInput = z.input<typeof contractorSchema>;

export const maintenanceSchema = z.object({
  property_id: uuid,
  apartment_id: optUuid,
  tenant_id: optUuid,
  contractor_id: optUuid,
  title: reqText(200),
  description: optText(5000),
  category: z.enum(MAINTENANCE_CATEGORIES),
  priority: z.enum(MAINTENANCE_PRIORITIES),
  status: z.enum(MAINTENANCE_STATUSES),
  due_date: optDate,
  estimated_cost: optNumber(0, 10_000_000),
  actual_cost: optNumber(0, 10_000_000),
});
export type MaintenanceInput = z.input<typeof maintenanceSchema>;

export const taskSchema = z.object({
  title: reqText(300),
  description: optText(5000),
  due_date: optDate,
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  property_id: optUuid,
  tenant_id: optUuid,
  maintenance_request_id: optUuid,
});
export type TaskInput = z.input<typeof taskSchema>;

export const paymentRecordSchema = z.object({
  payment_id: uuid,
  amount: z.coerce.number({ message: "Ungültiger Betrag" }).positive("Muss > 0 sein").max(10_000_000),
  paid_on: isoDate,
  method: z.enum(PAYMENT_METHODS),
  note: optText(500),
});
export type PaymentRecordInput = z.input<typeof paymentRecordSchema>;

export const conversationSchema = z.object({
  tenant_id: uuid,
  subject: reqText(300),
  category: z.enum(MESSAGE_CATEGORIES),
  body: z.string().trim().min(1, "Pflichtfeld").max(20000),
});
export type ConversationInput = z.input<typeof conversationSchema>;

export const messageSchema = z.object({
  conversation_id: uuid,
  subject: optText(300),
  body: z.string().trim().min(1, "Pflichtfeld").max(20000),
  direction: z.enum(["outbound", "inbound", "note"]),
});
