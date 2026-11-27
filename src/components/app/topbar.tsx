"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Bell, Building2, FileText, Globe, LogOut, Menu, Search, Settings, User, Users, Wrench, CreditCard, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useI18n } from "@/i18n/client";
import { cn, initials, relativeTime } from "@/lib/utils";
import { globalSearch, listNotifications, markNotificationsRead, setLocale, signOut, type SearchHit } from "@/server/shell";
import { SidebarContent } from "./sidebar";

type Notification = Awaited<ReturnType<typeof listNotifications>>["items"][number];

function GlobalSearch() {
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    const id = setTimeout(() => start(async () => setHits(await globalSearch(q))), 200);
    return () => clearTimeout(id);
  }, [q]);

  const icons = { property: Building2, tenant: Users, maintenance: Wrench, document: FileText };
  const go = (h: SearchHit) => {
    setOpen(false);
    setQ("");
    router.push(h.href);
  };

  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, hits.length - 1));
          if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
          if (e.key === "Enter" && hits[active]) go(hits[active]);
          if (e.key === "Escape") inputRef.current?.blur();
        }}
        placeholder={t.nav.searchPlaceholder}
        className="h-9 w-full rounded-lg border border-transparent bg-muted/70 pl-9 pr-12 text-sm outline-none transition placeholder:text-muted-foreground/80 hover:bg-muted focus:border-input focus:bg-card focus:ring-[3px] focus:ring-ring/10"
        aria-label={t.common.search}
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border bg-card px-1.5 text-[10px] font-medium text-muted-foreground sm:block">⌘K</kbd>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border bg-popover p-1 shadow-elevated">
          {pending && hits.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">{t.common.loading}</div>
          ) : hits.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">{t.common.noResults}</div>
          ) : (
            hits.map((h, i) => {
              const Icon = icons[h.type];
              return (
                <button
                  key={h.type + h.id}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(h)}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left", i === active && "bg-accent")}
                >
                  <span className="flex size-7 items-center justify-center rounded-md border bg-card"><Icon className="size-3.5 text-muted-foreground" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{h.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{h.subtitle}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { t, locale } = useI18n();
  const [data, setData] = useState<{ items: Notification[]; unread: number }>({ items: [], unread: 0 });
  const load = () => listNotifications().then(setData).catch(() => {});
  useEffect(() => {
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);
  const icon = (type: string) => (type.startsWith("maintenance") ? Wrench : type === "rent_overdue" ? CreditCard : type === "lease_expiring" ? FileText : Bell);
  return (
    <Popover onOpenChange={(o) => o && load()}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={t.notifications.title}>
          <Bell className="size-[18px]" />
          {data.unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-background">
              {data.unread > 9 ? "9+" : data.unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[22rem] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="text-sm font-semibold">{t.notifications.title}</span>
          {data.unread > 0 && (
            <button className="flex items-center gap-1 text-xs font-medium text-brand hover:underline" onClick={async () => { await markNotificationsRead(); load(); }}>
              <CheckCheck className="size-3.5" /> {t.notifications.markAllRead}
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {data.items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">{t.notifications.empty}</div>
          ) : (
            data.items.map((n) => {
              const Icon = icon(n.type);
              return (
                <Link
                  key={n.id}
                  href={n.link ?? "/notifications"}
                  onClick={() => !n.read_at && markNotificationsRead([n.id]).then(load)}
                  className={cn("flex gap-3 border-b px-4 py-3 last:border-0 hover:bg-subtle", !n.read_at && "bg-brand-soft/40")}
                >
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border bg-card"><Icon className="size-3.5 text-muted-foreground" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium leading-snug">{n.title}</span>
                    {n.body && <span className="mt-0.5 block text-xs text-muted-foreground line-clamp-2">{n.body}</span>}
                    <span className="mt-1 block text-[11px] text-muted-foreground">{relativeTime(n.created_at, locale)}</span>
                  </span>
                  {!n.read_at && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" />}
                </Link>
              );
            })
          )}
        </div>
        <Link href="/notifications" className="block border-t px-4 py-2.5 text-center text-xs font-medium text-muted-foreground hover:text-foreground">
          {t.notifications.viewAll}
        </Link>
      </PopoverContent>
    </Popover>
  );
}

export function Topbar({ name, email, usage }: { name: string; email: string; usage: { used: number; limit: number; plan: string } }) {
  const { t, locale } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md sm:px-6">
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu"><Menu className="size-5" /></Button>
        </SheetTrigger>
        <SheetContent side="left" className="bg-subtle">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent usage={usage} onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
      <GlobalSearch />
      <div className="ml-auto flex items-center gap-1">
        <Notifications />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="ml-1 flex items-center gap-2 rounded-full outline-none ring-ring/30 focus-visible:ring-[3px]" aria-label={t.nav.profile}>
              <Avatar className="size-8 ring-1 ring-border"><AvatarFallback>{initials(name || email)}</AvatarFallback></Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <div className="truncate text-sm font-medium text-foreground">{name || email}</div>
              <div className="truncate text-xs text-muted-foreground">{email}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link href="/settings"><User /> {t.nav.profile}</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link href="/settings/billing"><CreditCard /> {t.nav.billing}</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link href="/settings"><Settings /> {t.nav.settings}</Link></DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setLocale(locale === "de" ? "en" : "de")}>
              <Globe /> {locale === "de" ? "English" : "Deutsch"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => { try { sessionStorage.clear(); } catch {} void signOut(); }}><LogOut /> {t.nav.logout}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
