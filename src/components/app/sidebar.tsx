"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bot, Building2, CalendarCheck2, CreditCard, FileSignature, FileText, LayoutDashboard, MessagesSquare, Settings, Sparkles, Users, Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n";
import { Logo } from "./logo";

export function useNav() {
  const { t } = useI18n();
  return [
    { section: null, items: [
      { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
      { href: "/ai-assistant", label: t.nav.aiAssistant, icon: Bot, accent: true },
    ] },
    { section: t.nav.sectionManage, items: [
      { href: "/properties", label: t.nav.properties, icon: Building2 },
      { href: "/tenants", label: t.nav.tenants, icon: Users },
      { href: "/contracts", label: t.nav.contracts, icon: FileSignature },
      { href: "/maintenance", label: t.nav.maintenance, icon: Wrench },
    ] },
    { section: t.nav.sectionFinance, items: [
      { href: "/payments", label: t.nav.payments, icon: CreditCard },
      { href: "/documents", label: t.nav.documents, icon: FileText },
    ] },
    { section: t.nav.sectionWork, items: [
      { href: "/tasks", label: t.nav.tasks, icon: CalendarCheck2 },
      { href: "/messages", label: t.nav.messages, icon: MessagesSquare },
      { href: "/settings", label: t.nav.settings, icon: Settings },
    ] },
  ];
}

export function SidebarContent({ usage, onNavigate }: { usage: { used: number; limit: number; plan: string }; onNavigate?: () => void }) {
  const pathname = usePathname();
  const nav = useNav();
  const { t } = useI18n();
  const pct = Math.min(100, Math.round((usage.used / Math.max(usage.limit, 1)) * 100));
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center px-4">
        <Logo href="/dashboard" />
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3 scrollbar-thin">
        {nav.map((group, i) => (
          <div key={i}>
            {group.section && <div className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">{group.section}</div>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/")) || pathname === item.href;
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] font-medium transition-colors",
                        active ? "bg-card text-foreground shadow-[0_1px_2px_rgb(16_24_40/0.06)] ring-1 ring-border" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground", "accent" in item && item.accent && "text-brand")} />
                      <span className="truncate">{item.label}</span>
                      {"accent" in item && item.accent && <Sparkles className="ml-auto size-3 text-brand/70" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="m-3 rounded-xl border bg-card p-3 shadow-card">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium capitalize">{usage.plan === "demo" ? "Demo" : t.plans[usage.plan as "free"]?.name ?? usage.plan}</span>
          <span className="text-muted-foreground tabular">{fmt(t.nav.planUsage, { used: usage.used, limit: usage.limit })}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full transition-all", pct >= 100 ? "bg-amber-500" : "bg-brand")} style={{ width: `${pct}%` }} />
        </div>
        <Link href="/settings/billing" onClick={onNavigate} className="mt-2.5 block text-[12px] font-medium text-brand hover:underline">
          {t.nav.upgrade} →
        </Link>
      </div>
    </div>
  );
}

export function Sidebar({ usage }: { usage: { used: number; limit: number; plan: string } }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r bg-subtle lg:block">
      <SidebarContent usage={usage} />
    </aside>
  );
}
