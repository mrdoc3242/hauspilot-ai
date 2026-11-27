"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { markNotificationsRead } from "@/server/shell";

export function MarkAllReadButton() {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" loading={pending} onClick={() => start(async () => { await markNotificationsRead(); router.refresh(); })}>
      {!pending && <CheckCheck />} {t.notifications.markAllRead}
    </Button>
  );
}

export function MarkReadOnOpen({ id, unread, children }: { id: string; unread: boolean; children: React.ReactNode }) {
  return <div onClickCapture={() => { if (unread) void markNotificationsRead([id]); }}>{children}</div>;
}
