import { requireSession } from "@/lib/session";
import { effectivePlan, PLANS } from "@/lib/plans";
import { Sidebar } from "@/components/app/sidebar";
import { Topbar } from "@/components/app/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const { count } = await session.supabase.from("apartments").select("id", { count: "exact", head: true });
  const plan = effectivePlan(session.subscription);
  const demo = Boolean(session.organization.is_demo);
  const usage = { used: count ?? 0, limit: demo ? 50 : PLANS[plan].apartments, plan: demo ? "demo" : plan };
  return (
    <div className="min-h-dvh">
      <Sidebar usage={usage} />
      <div className="lg:pl-60">
        <Topbar name={session.profile?.full_name ?? ""} email={session.user.email ?? ""} usage={usage} />
        {demo && (
          <div className="border-b border-violet-200 bg-violet-50 px-4 py-1.5 text-center text-[12.5px] text-violet-900" role="status">
            Demo-Umgebung mit fiktiven Beispieldaten · Demo environment with fictitious sample data
          </div>
        )}
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
