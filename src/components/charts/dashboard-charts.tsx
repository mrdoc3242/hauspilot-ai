"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "@/i18n/client";
import { formatCurrency, formatMonth } from "@/lib/utils";
import type { MonthPoint } from "@/lib/dashboard";

// Palette validated with the dataviz validator (light surface): brand blue + aqua.
const C = { blue: "#3b5bdb", aqua: "#12b886", grid: "#eef0f3", axis: "#8a919e" };

const axisProps = { stroke: C.axis, fontSize: 11, tickLine: false, axisLine: false } as const;

function TooltipBox({ active, payload, label, format }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; format: (v: number) => string }) {
  const { locale } = useI18n();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-elevated">
      <div className="mb-1 font-medium">{label ? formatMonth(label, locale, "long") : ""}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto pl-3 font-medium tabular">{format(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex items-center gap-4 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: i.color }} />{i.label}</span>
      ))}
    </div>
  );
}

export function IncomeChart({ data }: { data: MonthPoint[] }) {
  const { t, locale } = useI18n();
  const money = (v: number) => formatCurrency(v, locale, { compact: true });
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.blue} stopOpacity={0.18} />
              <stop offset="100%" stopColor={C.blue} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="month" {...axisProps} tickFormatter={(v) => formatMonth(v, locale)} />
          <YAxis {...axisProps} width={64} tickFormatter={money} />
          <Tooltip content={<TooltipBox format={money} />} cursor={{ stroke: C.axis, strokeDasharray: 3 }} />
          <Area type="monotone" dataKey="received" name={t.dashboard.received} stroke={C.blue} strokeWidth={2} fill="url(#incomeFill)" activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PaymentHistoryChart({ data }: { data: MonthPoint[] }) {
  const { t, locale } = useI18n();
  const money = (v: number) => formatCurrency(v, locale, { compact: true });
  return (
    <div>
      <div className="mb-3"><Legend items={[{ label: t.dashboard.expected, color: C.blue }, { label: t.dashboard.received, color: C.aqua }]} /></div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis dataKey="month" {...axisProps} tickFormatter={(v) => formatMonth(v, locale)} />
            <YAxis {...axisProps} width={64} tickFormatter={money} />
            <Tooltip content={<TooltipBox format={money} />} cursor={{ fill: "rgba(15,17,21,0.04)" }} />
            <Bar dataKey="expected" name={t.dashboard.expected} fill={C.blue} radius={[4, 4, 0, 0]} maxBarSize={14} />
            <Bar dataKey="received" name={t.dashboard.received} fill={C.aqua} radius={[4, 4, 0, 0]} maxBarSize={14} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function OccupancyChart({ data }: { data: MonthPoint[] }) {
  const { t, locale } = useI18n();
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="month" {...axisProps} tickFormatter={(v) => formatMonth(v, locale)} />
          <YAxis {...axisProps} width={40} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
          <Tooltip content={<TooltipBox format={(v) => `${v}%`} />} cursor={{ stroke: C.axis, strokeDasharray: 3 }} />
          <Line type="monotone" dataKey="occupancy" name={t.dashboard.occupancyChart} stroke={C.blue} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: C.blue }} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MaintenanceChart({ data }: { data: MonthPoint[] }) {
  const { t, locale } = useI18n();
  const money = (v: number) => formatCurrency(v, locale, { compact: true });
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="month" {...axisProps} tickFormatter={(v) => formatMonth(v, locale)} />
          <YAxis {...axisProps} width={56} tickFormatter={money} />
          <Tooltip content={<TooltipBox format={money} />} cursor={{ fill: "rgba(15,17,21,0.04)" }} />
          <Bar dataKey="maintenance" name={t.dashboard.maintenanceChart} fill={C.blue} radius={[4, 4, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
