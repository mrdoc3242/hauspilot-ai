import { Logo } from "@/components/app/logo";
import { CheckCircle2 } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,560px)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} HausPilot AI · Wien · Berlin</p>
      </div>
      <div className="relative hidden overflow-hidden border-l bg-[#0f1115] lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_20%,rgba(91,124,250,0.35),transparent_70%)]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="font-display text-4xl leading-tight">„Seit HausPilot verbringe ich <em>Stunden weniger</em> mit Mietlisten und E-Mails.“</p>
          <p className="mt-4 text-sm text-white/60">Private Vermieterin, 12 Wohnungen in Graz</p>
          <ul className="mt-10 space-y-3 text-sm text-white/80">
            {["Mietzahlungen automatisch abgleichen", "Verträge per KI auslesen", "Reparaturen im Kanban-Board steuern", "DSGVO-konform, Daten in der EU"].map((x) => (
              <li key={x} className="flex items-center gap-2.5"><CheckCircle2 className="size-4 text-[#7c96ff]" />{x}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
