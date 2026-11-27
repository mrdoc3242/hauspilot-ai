import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight, Bell, Bot, Building2, Check, CreditCard, FileSearch, FileText, LayoutDashboard, Lock, MessagesSquare, Plus, Search, ShieldCheck, Sparkles, Upload, Users, Wrench,
} from "lucide-react";
import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/session";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "HausPilot AI – Verwalten Sie Ihre Immobilien. Nicht Ihren Papierkram.",
};

const features = [
  { icon: Building2, title: "Objekte & Wohnungen", text: "Alle Gebäude, Einheiten, Flächen und Mieten an einem Ort – mit Belegungsstatus in Echtzeit." },
  { icon: CreditCard, title: "Mietzahlungen im Griff", text: "Automatische Soll-Stellungen, CSV-Bankimport und intelligente Zuordnung zu offenen Mieten." },
  { icon: FileSearch, title: "Verträge per KI auslesen", text: "PDF hochladen – die KI extrahiert Mieter, Laufzeit, Miete, Kaution und wichtige Klauseln zur Prüfung." },
  { icon: Wrench, title: "Reparaturen im Kanban", text: "Tickets mit Priorität, Fotos, Handwerkern, internen Kommentaren und Kostenverfolgung." },
  { icon: MessagesSquare, title: "Mieterkommunikation", text: "Nachrichtenverlauf pro Mieter, KI-Entwürfe für Antworten und E-Mail-Versand nach Freigabe." },
  { icon: Bell, title: "Erinnerungen & Fristen", text: "Auslaufende Verträge, überfällige Mieten und offene Tickets – Sie werden rechtzeitig informiert." },
];

const faqs = [
  { q: "Für wen ist HausPilot AI gedacht?", a: "Für private Vermieter mit 1–30 Wohnungen, kleine Hausverwaltungen und Immobilieninvestoren in Österreich und Deutschland." },
  { q: "Kann ich HausPilot kostenlos testen?", a: "Ja. Der kostenlose Tarif umfasst bis zu 2 Wohnungen ohne zeitliche Begrenzung – keine Kreditkarte erforderlich." },
  { q: "Wie sicher sind meine Daten?", a: "Jede Organisation ist durch Row Level Security auf Datenbankebene isoliert. Dokumente liegen in privaten Speicherbereichen und sind nur über kurzlebige, signierte Links abrufbar." },
  { q: "Trifft die KI Entscheidungen für mich?", a: "Nein. Die KI liest Ihre Daten, fasst zusammen und macht Vorschläge. Aufgaben, Nachrichten und Vertragsdaten werden erst nach Ihrer ausdrücklichen Bestätigung gespeichert oder versendet. Sie ersetzt keine Rechtsberatung." },
  { q: "Gibt es eine direkte Bankanbindung?", a: "Aktuell importieren Sie Kontoumsätze als CSV-Datei Ihrer Bank. HausPilot ordnet die Buchungen automatisch den offenen Mieten zu – Sie bestätigen jede Zuordnung." },
  { q: "Kann ich jederzeit kündigen?", a: "Ja, monatlich kündbar über das Kundenportal. Ihre Daten bleiben bis zum Ende des Abrechnungszeitraums verfügbar." },
];

export default async function LandingPage() {
  const session = await getSession();
  const loggedIn = !!session;
  return (
    <div className="bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-transparent bg-white/75 backdrop-blur-lg supports-[backdrop-filter]:bg-white/60">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#funktionen" className="hover:text-foreground">Funktionen</a>
            <a href="#ki" className="hover:text-foreground">KI-Assistent</a>
            <a href="#preise" className="hover:text-foreground">Preise</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            {loggedIn ? (
              <Button asChild size="sm"><Link href="/dashboard">Zum Dashboard <ArrowRight /></Link></Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/login">Anmelden</Link></Button>
                <Button asChild size="sm"><Link href="/register">Kostenlos starten</Link></Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]" />
        <div className="absolute left-1/2 top-[-10%] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(91,124,250,0.20),transparent)]" />
        <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-16 text-center sm:pt-24">
          <Link href="#ki" className="inline-flex items-center gap-2 rounded-full border bg-white/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-card backdrop-blur transition hover:text-foreground">
            <span className="flex size-4 items-center justify-center rounded-full bg-brand-soft"><Sparkles className="size-2.5 text-brand" /></span>
            <span className="sm:hidden">Neu: KI-Assistent</span><span className="hidden sm:inline">Neu: KI-Assistent, der Ihre echten Daten versteht</span>
            <ArrowRight className="size-3" />
          </Link>
          <h1 className="mx-auto mt-7 max-w-4xl text-balance text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl md:text-7xl">
            Verwalten Sie Ihre Immobilien.{" "}
            <span className="font-display font-normal italic tracking-[-0.01em] text-brand">Nicht Ihren Papierkram.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-[17px] leading-relaxed text-muted-foreground sm:text-lg">
            HausPilot AI automatisiert Ihre Immobilienverwaltung – von Mietzahlungen und Reparaturen bis hin zu Dokumenten und Mieterkommunikation.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="brand" className="h-12 px-7 text-[15px]"><Link href="/register">Kostenlos starten <ArrowRight /></Link></Button>
            <Button asChild size="lg" variant="outline" className="h-12 px-7 text-[15px]"><a href="#funktionen">Funktionen ansehen</a></Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Bis zu 2 Wohnungen kostenlos · Keine Kreditkarte · Made for 🇦🇹 🇩🇪</p>

          <DashboardPreview />
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y bg-subtle">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 text-center md:grid-cols-4">
          {[
            ["Ø 6 Std.", "weniger Verwaltungsaufwand pro Monat"],
            ["100 %", "Ihrer Daten mandantengetrennt"],
            ["CSV", "Import von allen gängigen Banken"],
            ["DE · EN", "Mehrsprachige Oberfläche"],
          ].map(([k, v]) => (
            <div key={k}><div className="text-2xl font-semibold tracking-tight">{k}</div><div className="mt-1 text-[13px] text-muted-foreground">{v}</div></div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="funktionen" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-brand">Funktionen</p>
          <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Alles, was Vermieter wirklich brauchen.</h2>
          <p className="mt-4 text-muted-foreground">Keine überladene Software für Großkonzerne – sondern ein klares Werkzeug für Ihren Alltag.</p>
        </div>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="group bg-white p-7 transition-colors hover:bg-subtle/60">
              <div className="flex size-10 items-center justify-center rounded-xl border bg-white shadow-card transition group-hover:border-brand/30">
                <f.icon className="size-[18px] text-foreground" />
              </div>
              <h3 className="mt-5 font-semibold tracking-tight">{f.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* AI section */}
      <section id="ki" className="scroll-mt-20 bg-[#0f1115] text-white">
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 overflow-hidden px-5 py-24 lg:grid-cols-2">
          <div className="pointer-events-none absolute right-0 top-0 h-[480px] w-[480px] rounded-full bg-[radial-gradient(closest-side,rgba(91,124,250,0.35),transparent)]" />
          <div className="relative">
            <p className="text-sm font-medium text-[#8ea4ff]">KI-Assistent</p>
            <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Fragen Sie Ihr Portfolio – <span className="font-display font-normal italic">einfach auf Deutsch.</span></h2>
            <p className="mt-4 leading-relaxed text-white/65">Der Assistent greift sicher auf Ihre eigenen Daten zu, beantwortet Fragen, fasst zusammen und entwirft Nachrichten. Er erfindet keine Zahlen – und ändert nichts ohne Ihre Bestätigung.</p>
            <ul className="mt-8 space-y-3 text-sm text-white/80">
              {["Nur Lesezugriff auf Ihre eigene Organisation", "Aufgaben & Nachrichten erst nach Bestätigung", "Vertrags- und Rechnungsanalyse aus PDFs", "Antwortet mit echten Zahlen – oder sagt, dass sie fehlen"].map((x) => (
                <li key={x} className="flex items-center gap-2.5"><Check className="size-4 text-[#8ea4ff]" />{x}</li>
              ))}
            </ul>
          </div>
          <div className="relative rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur">
            <div className="flex items-center gap-2 border-b border-white/10 pb-4 text-sm font-medium"><Bot className="size-4 text-[#8ea4ff]" /> HausPilot Assistent</div>
            <div className="space-y-4 pt-5 text-[14px]">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-[#3b5bdb] px-4 py-2.5">Welche Wohnungen haben diesen Monat noch nicht bezahlt?</div>
              <div className="flex items-center gap-1.5 text-xs text-white/45"><Search className="size-3" /> Zahlungen abgefragt</div>
              <div className="max-w-[90%] rounded-2xl rounded-bl-md bg-white/[0.07] px-4 py-3 leading-relaxed text-white/85">
                Für diesen Monat sind <strong className="text-white">2 Zahlungen</strong> offen:
                <ul className="mt-2 space-y-1 text-white/75">
                  <li>• Top 3, Gumpendorfer Str. – 1.030,00 € (fällig am 3.)</li>
                  <li>• Whg. 2, Leonhardstraße – 845,00 € (teilweise bezahlt)</li>
                </ul>
                <span className="mt-2 block">Soll ich eine freundliche Zahlungserinnerung entwerfen?</span>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="text-xs text-white/50">Vorgeschlagene Aufgabe</div>
                <div className="mt-1 font-medium">Zahlungserinnerung an Top 3 senden</div>
                <div className="mt-3 flex gap-2">
                  <span className="rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#0f1115]">Aufgabe anlegen</span>
                  <span className="rounded-md border border-white/15 px-2.5 py-1 text-xs text-white/70">Verwerfen</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-brand">So funktioniert&apos;s</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">In drei Schritten startklar.</h2>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            { icon: Plus, n: "01", t: "Objekte anlegen", d: "Erfassen Sie Gebäude und Wohnungen mit Fläche, Miete und Betriebskosten – in wenigen Minuten." },
            { icon: Upload, n: "02", t: "Mieter & Verträge importieren", d: "Laden Sie Mietverträge als PDF hoch. Die KI liest die Daten aus, Sie bestätigen." },
            { icon: LayoutDashboard, n: "03", t: "Zurücklehnen & steuern", d: "Zahlungen, Reparaturen und Fristen im Dashboard – HausPilot erinnert Sie rechtzeitig." },
          ].map((s) => (
            <div key={s.n} className="relative rounded-2xl border bg-white p-7 shadow-card">
              <span className="absolute right-6 top-6 font-display text-4xl italic text-muted-foreground/30">{s.n}</span>
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-soft"><s.icon className="size-[18px] text-brand" /></div>
              <h3 className="mt-5 font-semibold">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="preise" className="scroll-mt-20 border-t bg-subtle">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-medium text-brand">Preise</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Transparent. Monatlich kündbar.</h2>
            <p className="mt-4 text-muted-foreground">Starten Sie kostenlos mit bis zu 2 Wohnungen. Upgraden Sie, wenn Ihr Portfolio wächst.</p>
          </div>
          <div className="mt-14 grid gap-5 lg:grid-cols-3">
            {([
              { id: "starter", name: "Starter", desc: "Für private Vermieter", popular: false },
              { id: "pro", name: "Pro", desc: "Für wachsende Portfolios", popular: true },
              { id: "business", name: "Business", desc: "Für Hausverwaltungen", popular: false },
            ] as const).map((p) => (
              <div key={p.id} className={`relative flex flex-col rounded-2xl border bg-white p-7 ${p.popular ? "border-foreground shadow-elevated ring-1 ring-foreground" : "shadow-card"}`}>
                {p.popular && <span className="absolute -top-3 left-7 rounded-full bg-foreground px-2.5 py-0.5 text-[11px] font-medium text-white">Beliebt</span>}
                <h3 className="font-semibold">{p.name}</h3>
                <p className="text-sm text-muted-foreground">{p.desc}</p>
                <div className="mt-6 flex items-baseline gap-1"><span className="text-4xl font-semibold tracking-tight">€{PLANS[p.id].price}</span><span className="text-sm text-muted-foreground">/ Monat</span></div>
                <p className="mt-1 text-sm font-medium">Bis zu {PLANS[p.id].apartments} Wohnungen</p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {["Objekte, Mieter, Verträge & Zahlungen", "KI-Assistent & Vertragsanalyse", "CSV-Bankimport mit Zuordnung", "E-Mail-Versand an Mieter", ...(p.id === "business" ? ["Priorisierter Support"] : [])].map((f) => (
                    <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />{f}</li>
                  ))}
                </ul>
                <Button asChild className="mt-8" variant={p.popular ? "default" : "outline"}><Link href={`/register?plan=${p.id}`}>Kostenlos starten</Link></Button>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-muted-foreground">Alle Preise zzgl. gesetzlicher USt. Zahlung sicher über Stripe.</p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-24">
        <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">Häufige Fragen</h2>
        <div className="mt-12 divide-y rounded-2xl border bg-white shadow-card">
          {faqs.map((f) => (
            <details key={f.q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <Plus className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-24">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-[#0f1115] px-6 py-16 text-center text-white sm:px-16">
          <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:44px_44px]" />
          <div className="absolute left-1/2 top-0 h-72 w-[700px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(91,124,250,0.4),transparent)]" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-balance text-3xl font-semibold tracking-tight sm:text-5xl">Mehr Zeit für das, <span className="font-display font-normal italic">was zählt.</span></h2>
            <p className="mx-auto mt-4 max-w-xl text-white/65">Richten Sie Ihr erstes Objekt in unter fünf Minuten ein – kostenlos und ohne Kreditkarte.</p>
            <Button asChild size="lg" className="mt-8 h-12 bg-white px-7 text-[15px] text-[#0f1115] hover:bg-white/90"><Link href="/register">Kostenlos starten <ArrowRight /></Link></Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 text-sm md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-muted-foreground">Die KI-gestützte Immobilienverwaltung für private Vermieter und kleine Hausverwaltungen in Österreich und Deutschland.</p>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5" /> Mandantentrennung per Row Level Security · <Lock className="size-3.5" /> Private Dokumentenspeicher</p>
          </div>
          <div>
            <div className="font-medium">Produkt</div>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              <li><a href="#funktionen" className="hover:text-foreground">Funktionen</a></li>
              <li><a href="#preise" className="hover:text-foreground">Preise</a></li>
              <li><Link href="/login" className="hover:text-foreground">Anmelden</Link></li>
            </ul>
          </div>
          <div>
            <div className="font-medium">Rechtliches</div>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              <li><span>Impressum</span></li>
              <li><span>Datenschutz</span></li>
              <li><span>AGB</span></li>
            </ul>
          </div>
        </div>
        <div className="border-t py-6 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} HausPilot AI. Alle Rechte vorbehalten.</div>
      </footer>
    </div>
  );
}

/** Illustrative product preview (static marketing visual, not live data). */
function DashboardPreview() {
  const bars = [62, 70, 68, 75, 80, 78, 85, 88, 84, 92, 95, 97];
  return (
    <div className="relative mx-auto mt-16 max-w-5xl">
      <div className="absolute -inset-x-8 -bottom-8 top-12 rounded-[32px] bg-gradient-to-b from-brand/10 to-transparent blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border bg-white text-left shadow-[0_30px_80px_-20px_rgba(16,24,40,0.25)] ring-1 ring-black/[0.03]">
        <div className="flex items-center gap-1.5 border-b bg-subtle px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 rounded-md border bg-white px-3 py-0.5 text-[11px] text-muted-foreground">app.hauspilot.ai/dashboard</span>
        </div>
        <div className="grid grid-cols-[180px_1fr] max-md:grid-cols-1">
          <div className="hidden border-r bg-subtle p-3 md:block">
            {[[LayoutDashboard, "Dashboard", true], [Bot, "KI-Assistent"], [Building2, "Objekte"], [Users, "Mieter"], [FileText, "Mietverträge"], [Wrench, "Reparaturen"], [CreditCard, "Zahlungen"]].map(([Icon, label, active]) => {
              const I = Icon as typeof Bot;
              return <div key={label as string} className={`mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] ${active ? "bg-white font-medium shadow-sm ring-1 ring-border" : "text-muted-foreground"}`}><I className="size-3.5" />{label as string}</div>;
            })}
          </div>
          <div className="p-5">
            <div className="text-[15px] font-semibold">Guten Tag, Anna</div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Wohnungen", "24"], ["Belegung", "96 %"], ["Soll-Miete", "€ 21.480"], ["Offen", "€ 1.875"]].map(([k, v]) => (
                <div key={k} className="rounded-lg border p-3"><div className="text-[11px] text-muted-foreground">{k}</div><div className="mt-1 text-lg font-semibold tabular">{v}</div></div>
              ))}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[1.6fr_1fr]">
              <div className="rounded-lg border p-3">
                <div className="text-[12px] font-medium">Mieteinnahmen</div>
                <div className="mt-3 flex h-28 items-end gap-1.5">
                  {bars.map((h, i) => <div key={i} className="flex-1 rounded-t-[3px] bg-brand" style={{ height: `${h}%`, opacity: 0.35 + (i / bars.length) * 0.65 }} />)}
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-1 text-[12px] font-medium"><Sparkles className="size-3 text-brand" /> KI-Einblicke</div>
                <div className="mt-2 space-y-2 text-[11px] text-muted-foreground">
                  <div className="rounded-md bg-amber-50 p-2 text-amber-800">2 Mietverträge laufen in 60 Tagen aus.</div>
                  <div className="rounded-md bg-emerald-50 p-2 text-emerald-800">Zahlungsquote im Oktober: 98 %.</div>
                  <div className="rounded-md bg-blue-50 p-2 text-blue-800">3 Tickets ohne Handwerker.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
