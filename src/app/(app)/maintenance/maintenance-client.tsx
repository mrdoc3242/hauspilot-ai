"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Euro, HardHat, ImagePlus, Kanban, List, MessageSquare, MoreHorizontal, Pencil, Send, Trash2, Users2, Wrench } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { ConfirmDelete } from "@/components/app/confirm-delete";
import { DocumentUploadDialog } from "@/components/forms/document-upload";
import { MaintenanceDialog, type MaintOptions, type Ticket } from "@/components/forms/maintenance-dialog";
import { ContractorDialog } from "@/components/forms/contractor-dialog";
import { useI18n } from "@/i18n/client";
import { addMaintenanceComment, deleteContractor, deleteMaintenance, getMaintenanceDetail, setMaintenanceStatus } from "@/server/maintenance";
import { MAINTENANCE_STATUSES } from "@/lib/validation/schemas";
import { cn, formatCurrency, formatDate, relativeTime } from "@/lib/utils";

export type TicketRow = Ticket & {
  reported_at: string;
  completed_at: string | null;
  property_name: string;
  apartment_label: string | null;
  contractor_name: string | null;
  tenant_name: string | null;
};
export type ContractorRow = { id: string; name: string; company: string | null; trade: string | null; email: string | null; phone: string | null; notes: string | null; open: number };

const COLUMN_ACCENT: Record<string, string> = {
  new: "bg-blue-500", waiting_review: "bg-violet-500", assigned: "bg-amber-500", in_progress: "bg-orange-500", completed: "bg-emerald-500", cancelled: "bg-slate-400",
};

export function MaintenanceView({ tickets, contractors, options }: { tickets: TicketRow[]; contractors: ContractorRow[]; options: MaintOptions }) {
  const { t } = useI18n();
  const router = useRouter();
  const sp = useSearchParams();
  const pathname = usePathname();
  const [selected, setSelected] = useState<string | null>(sp.get("ticket"));
  const [optimistic, setOptimistic] = useState<Record<string, string>>({});
  const [, start] = useTransition();
  // Local state for instant tab switches; the URL is kept in sync without a server round trip.
  const [view, setViewState] = useState(sp.get("view") ?? "board");

  useEffect(() => setOptimistic({}), [tickets]);

  const rows = useMemo(() => tickets.map((x) => (optimistic[x.id] ? { ...x, status: optimistic[x.id] as Ticket["status"] } : x)), [tickets, optimistic]);

  const move = (id: string, status: (typeof MAINTENANCE_STATUSES)[number]) => {
    setOptimistic((o) => ({ ...o, [id]: status }));
    start(async () => {
      const res = await setMaintenanceStatus({ id, status });
      if (!res.ok) { toast.error(res.error); setOptimistic((o) => { const n = { ...o }; delete n[id]; return n; }); }
      else router.refresh();
    });
  };

  const openTicket = (id: string | null) => {
    setSelected(id);
    const next = new URLSearchParams(sp.toString());
    if (id) next.set("ticket", id); else next.delete("ticket");
    window.history.replaceState(null, "", `${pathname}?${next.toString()}`);
  };

  const setView = (v: string) => {
    setViewState(v);
    const next = new URLSearchParams(window.location.search);
    next.set("view", v);
    window.history.replaceState(null, "", `${pathname}?${next.toString()}`);
  };

  const current = rows.find((x) => x.id === selected) ?? null;

  return (
    <>
      <Tabs value={view} onValueChange={setView}>
        <TabsList>
          <TabsTrigger value="board"><Kanban /> {t.maintenance.board}</TabsTrigger>
          <TabsTrigger value="table"><List /> {t.maintenance.table}</TabsTrigger>
          <TabsTrigger value="contractors"><HardHat /> {t.maintenance.contractors}</TabsTrigger>
        </TabsList>
        <TabsContent value="board">
          {rows.length === 0 ? <Card><EmptyState icon={Wrench} title={t.maintenance.emptyTitle} description={t.maintenance.emptyBody} /></Card> : <Board rows={rows} onMove={move} onOpen={openTicket} />}
        </TabsContent>
        <TabsContent value="table">
          <Card className="overflow-hidden">
            {rows.length === 0 ? <EmptyState icon={Wrench} title={t.maintenance.emptyTitle} /> : <TicketTable rows={rows} onOpen={openTicket} />}
          </Card>
        </TabsContent>
        <TabsContent value="contractors"><ContractorsTab contractors={contractors} /></TabsContent>
      </Tabs>
      <TicketSheet ticket={current} options={options} onClose={() => openTicket(null)} onMove={move} />
    </>
  );
}

function Board({ rows, onMove, onOpen }: { rows: TicketRow[]; onMove: (id: string, s: (typeof MAINTENANCE_STATUSES)[number]) => void; onOpen: (id: string) => void }) {
  const { t } = useI18n();
  const [dragOver, setDragOver] = useState<string | null>(null);
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 scrollbar-thin sm:mx-0 sm:px-0">
      {MAINTENANCE_STATUSES.map((status) => {
        const items = rows.filter((r) => r.status === status);
        return (
          <div
            key={status}
            onDragOver={(e) => { e.preventDefault(); setDragOver(status); }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(e) => { e.preventDefault(); setDragOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) onMove(id, status); }}
            className={cn("flex w-[272px] shrink-0 snap-start flex-col rounded-xl border bg-subtle/80 transition-colors", dragOver === status && "border-brand/40 bg-brand-soft/60")}
          >
            <div className="flex items-center gap-2 px-3 py-2.5">
              <span className={cn("size-2 rounded-full", COLUMN_ACCENT[status])} />
              <span className="text-[13px] font-semibold">{t.maintenance.statuses[status]}</span>
              <span className="ml-auto rounded-md bg-card px-1.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border">{items.length}</span>
            </div>
            <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
              {items.map((x) => (
                <div
                  key={x.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", x.id)}
                  onClick={() => onOpen(x.id)}
                  className="group cursor-pointer rounded-lg border bg-card p-3 shadow-card transition hover:border-foreground/15 hover:shadow-elevated active:cursor-grabbing"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[13px] font-medium leading-snug">{x.title}</span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <button className="-mr-1 -mt-0.5 rounded p-0.5 text-muted-foreground opacity-60 hover:bg-accent group-hover:opacity-100" aria-label={t.maintenance.moveTo}><MoreHorizontal className="size-4" /></button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuLabel>{t.maintenance.moveTo}</DropdownMenuLabel>
                        {MAINTENANCE_STATUSES.filter((s) => s !== x.status).map((s) => (
                          <DropdownMenuItem key={s} onSelect={() => onMove(x.id, s)}><span className={cn("size-2 rounded-full", COLUMN_ACCENT[s])} />{t.maintenance.statuses[s]}</DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="mt-1 truncate text-[12px] text-muted-foreground">{x.property_name}{x.apartment_label ? ` · ${x.apartment_label}` : ""}</div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <StatusBadge kind="priority" value={x.priority} />
                    <span className="text-[11px] text-muted-foreground">{t.maintenance.categories[x.category as "general"]}</span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                    <span className={cn("flex items-center gap-1", !x.contractor_name && "text-amber-600")}><HardHat className="size-3" />{x.contractor_name ?? t.maintenance.unassigned}</span>
                    <span>{x.due_date ? formatDate(x.due_date) : relativeTime(x.reported_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TicketTable({ rows, onOpen }: { rows: TicketRow[]; onOpen: (id: string) => void }) {
  const { t, locale } = useI18n();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t.maintenance.titleField}</TableHead>
          <TableHead>{t.maintenance.property}</TableHead>
          <TableHead>{t.maintenance.priority}</TableHead>
          <TableHead>{t.maintenance.status}</TableHead>
          <TableHead className="hidden md:table-cell">{t.maintenance.contractor}</TableHead>
          <TableHead className="hidden lg:table-cell">{t.maintenance.reportedAt}</TableHead>
          <TableHead className="text-right">{t.maintenance.actualCost}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((x) => (
          <TableRow key={x.id} className="cursor-pointer" onClick={() => onOpen(x.id)}>
            <TableCell className="max-w-72 truncate font-medium">{x.title}</TableCell>
            <TableCell className="text-muted-foreground">{x.property_name}{x.apartment_label ? ` · ${x.apartment_label}` : ""}</TableCell>
            <TableCell><StatusBadge kind="priority" value={x.priority} /></TableCell>
            <TableCell><StatusBadge kind="maintenance" value={x.status} /></TableCell>
            <TableCell className="hidden md:table-cell">{x.contractor_name ?? <span className="text-amber-600">{t.maintenance.unassigned}</span>}</TableCell>
            <TableCell className="hidden lg:table-cell text-muted-foreground tabular">{formatDate(x.reported_at, locale)}</TableCell>
            <TableCell className="text-right tabular">{x.actual_cost !== null ? formatCurrency(x.actual_cost, locale) : x.estimated_cost ? <span className="text-muted-foreground">~{formatCurrency(x.estimated_cost, locale)}</span> : "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

type Detail = Awaited<ReturnType<typeof getMaintenanceDetail>> extends infer R ? (R extends { ok: true; data?: infer D } ? D : never) : never;

function TicketSheet({ ticket, options, onClose, onMove }: { ticket: TicketRow | null; options: MaintOptions; onClose: () => void; onMove: (id: string, s: (typeof MAINTENANCE_STATUSES)[number]) => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [comment, setComment] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [pending, start] = useTransition();
  const id = ticket?.id;

  const load = (ticketId: string) => getMaintenanceDetail({ id: ticketId }).then((r) => r.ok && r.data && setDetail(r.data));
  useEffect(() => { setDetail(null); if (id) load(id); }, [id]);

  return (
    <Sheet open={!!ticket} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-[min(36rem,100vw)] overflow-y-auto">
        {ticket && (
          <div className="flex flex-col">
            <div className="sticky top-0 z-10 border-b bg-card/95 px-6 py-4 backdrop-blur">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <SheetTitle className="text-lg font-semibold leading-snug">{ticket.title}</SheetTitle>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{ticket.property_name}{ticket.apartment_label ? ` · ${ticket.apartment_label}` : ""}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="outline" size="icon-sm" onClick={() => setEditOpen(true)} aria-label={t.common.edit}><Pencil /></Button>
                  <ConfirmDelete successMessage={t.maintenance.deleted} onConfirm={() => deleteMaintenance({ id: ticket.id })} onDone={() => { onClose(); router.refresh(); }} trigger={<Button variant="outline" size="icon-sm" aria-label={t.common.delete}><Trash2 className="text-destructive" /></Button>} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><button><StatusBadge kind="maintenance" value={ticket.status} className="cursor-pointer" /></button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {MAINTENANCE_STATUSES.map((s) => <DropdownMenuItem key={s} onSelect={() => onMove(ticket.id, s)}><span className={cn("size-2 rounded-full", COLUMN_ACCENT[s])} />{t.maintenance.statuses[s]}</DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
                <StatusBadge kind="priority" value={ticket.priority} />
                <span className="text-xs text-muted-foreground">{t.maintenance.categories[ticket.category as "general"]}</span>
              </div>
            </div>
            <div className="space-y-6 px-6 py-5">
              {ticket.description && <p className="whitespace-pre-wrap text-sm leading-relaxed">{ticket.description}</p>}
              <dl className="grid grid-cols-2 gap-3 text-[13px]">
                <Meta icon={HardHat} label={t.maintenance.contractor} value={ticket.contractor_name ?? t.maintenance.unassigned} />
                <Meta icon={Users2} label={t.maintenance.tenant} value={ticket.tenant_name ?? "—"} />
                <Meta icon={Calendar} label={t.maintenance.reportedAt} value={formatDate(ticket.reported_at, locale)} />
                <Meta icon={Calendar} label={t.maintenance.dueDate} value={formatDate(ticket.due_date as string, locale)} />
                <Meta icon={Euro} label={t.maintenance.estimatedCost} value={ticket.estimated_cost ? formatCurrency(ticket.estimated_cost as number, locale) : "—"} />
                <Meta icon={Euro} label={t.maintenance.actualCost} value={ticket.actual_cost ? formatCurrency(ticket.actual_cost as number, locale) : "—"} />
              </dl>

              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-sm font-semibold">{t.maintenance.photos}</h4>
                  <DocumentUploadDialog defaultCategory="maintenance" accept="image/jpeg,image/png,image/webp,application/pdf" links={{ maintenance_request_id: ticket.id, property_id: ticket.property_id, apartment_id: (ticket.apartment_id as string) || undefined }} onUploaded={() => load(ticket.id)} trigger={<Button size="sm" variant="outline"><ImagePlus /> {t.maintenance.addPhoto}</Button>} />
                </div>
                {!detail ? <div className="h-16 animate-pulse rounded-lg bg-muted" /> : detail.attachments.length === 0 ? <p className="text-[13px] text-muted-foreground">—</p> : (
                  <div className="grid grid-cols-3 gap-2">
                    {detail.attachments.map((a) => a.url ? (
                      <a key={a.id} href={a.url} target="_blank" rel="noopener" className="block aspect-square overflow-hidden rounded-lg border bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.url} alt={a.name} className="size-full object-cover transition hover:scale-105" />
                      </a>
                    ) : (
                      <div key={a.id} className="flex aspect-square items-center justify-center rounded-lg border bg-subtle p-2 text-center text-[11px] text-muted-foreground">{a.name}</div>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><MessageSquare className="size-4 text-muted-foreground" /> {t.maintenance.comments}</h4>
                <div className="space-y-2.5">
                  {detail?.comments.map((c) => (
                    <div key={c.id} className="rounded-lg border bg-subtle/70 p-3">
                      <div className="flex items-center justify-between text-[11.5px] text-muted-foreground"><span className="font-medium text-foreground">{c.author}</span><span>{relativeTime(c.created_at, locale)}</span></div>
                      <p className="mt-1 whitespace-pre-wrap text-[13px]">{c.body}</p>
                    </div>
                  ))}
                </div>
                <form className="mt-3 flex gap-2" onSubmit={(e) => {
                  e.preventDefault();
                  if (!comment.trim()) return;
                  start(async () => {
                    const res = await addMaintenanceComment({ request_id: ticket.id, body: comment });
                    if (res.ok) { setComment(""); load(ticket.id); } else toast.error(res.error);
                  });
                }}>
                  <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t.maintenance.commentPlaceholder} className="min-h-0" />
                  <Button type="submit" size="icon" loading={pending} aria-label={t.maintenance.addComment}>{!pending && <Send />}</Button>
                </form>
              </section>

              <section>
                <h4 className="mb-2 text-sm font-semibold">{t.maintenance.history}</h4>
                <ol className="relative space-y-3 border-l pl-4">
                  {detail?.history.map((h) => (
                    <li key={h.id} className="text-[12.5px]">
                      <span className="absolute -left-[5px] mt-1 size-2.5 rounded-full border-2 border-card bg-slate-300" />
                      <span className="font-medium">{h.summary}</span>
                      <span className="block text-[11px] text-muted-foreground">{relativeTime(h.created_at, locale)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
            <MaintenanceDialog ticket={ticket} options={options} open={editOpen} onOpenChange={setEditOpen} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Meta({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="rounded-lg border p-2.5">
      <dt className="flex items-center gap-1 text-[11.5px] text-muted-foreground"><Icon className="size-3" />{label}</dt>
      <dd className="mt-0.5 truncate font-medium">{value}</dd>
    </div>
  );
}

function ContractorsTab({ contractors }: { contractors: ContractorRow[] }) {
  const { t } = useI18n();
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b px-5 py-3">
        <span className="text-sm font-semibold">{t.maintenance.contractors}</span>
        <ContractorDialog trigger={<Button size="sm"><HardHat /> {t.contractors.new}</Button>} />
      </div>
      {contractors.length === 0 ? <EmptyState compact icon={HardHat} title={t.contractors.emptyTitle} description={t.contractors.emptyBody} /> : (
        <Table>
          <TableHeader><TableRow>
            <TableHead>{t.contractors.name}</TableHead><TableHead>{t.contractors.trade}</TableHead><TableHead className="hidden md:table-cell">{t.common.email}</TableHead>
            <TableHead className="hidden md:table-cell">{t.common.phone}</TableHead><TableHead className="text-right">{t.contractors.openTickets}</TableHead><TableHead />
          </TableRow></TableHeader>
          <TableBody>
            {contractors.map((c) => (
              <TableRow key={c.id}>
                <TableCell><div className="font-medium">{c.name}</div><div className="text-xs text-muted-foreground">{c.company}</div></TableCell>
                <TableCell>{c.trade ?? "—"}</TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">{c.email ?? "—"}</TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">{c.phone ?? "—"}</TableCell>
                <TableCell className="text-right tabular">{c.open}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <ContractorDialog contractor={c} trigger={<Button variant="ghost" size="icon-sm" aria-label={t.common.edit}><Pencil className="text-muted-foreground" /></Button>} />
                    <ConfirmDelete successMessage={t.contractors.deleted} onConfirm={() => deleteContractor({ id: c.id })} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
void DropdownMenuSeparator;
