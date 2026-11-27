import type { Metadata } from "next";
import { pageContext } from "@/lib/session";
import { integrations } from "@/lib/env";
import { AssistantChat } from "./assistant-chat";

export const metadata: Metadata = { title: "KI-Assistent" };

export default async function AiAssistantPage() {
  const { profile, user } = await pageContext();
  return <AssistantChat enabled={integrations.anthropic()} firstName={profile?.full_name?.split(" ")[0] ?? null} userId={user.id} />;
}
