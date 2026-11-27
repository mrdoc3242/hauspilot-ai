import "server-only";
import { Resend } from "resend";
import { integrations } from "./env";

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("RESEND_API_KEY / RESEND_FROM_EMAIL not configured");
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Minimal, client-safe HTML wrapper for plain-text messages. */
export function renderEmailHtml(body: string, orgName: string) {
  const paragraphs = escapeHtml(body).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br/>")}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#f6f7f9;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#14171f">
<div style="max-width:560px;margin:0 auto;padding:32px 16px"><div style="background:#fff;border:1px solid #e7e8ec;border-radius:12px;padding:28px;font-size:15px;line-height:1.6">${paragraphs}</div>
<p style="text-align:center;color:#8a919e;font-size:12px;margin-top:16px">${escapeHtml(orgName)} · gesendet mit HausPilot AI</p></div></body></html>`;
}

export async function sendEmail(opts: { to: string; subject: string; text: string; replyTo?: string | null; orgName: string }) {
  if (!integrations.resend()) throw new EmailNotConfiguredError();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const from = `${opts.orgName.replace(/[<>"]/g, "")} <${process.env.RESEND_FROM_EMAIL}>`;
  const { data, error } = await resend.emails.send({
    from,
    to: [opts.to],
    subject: opts.subject,
    text: opts.text,
    html: renderEmailHtml(opts.text, opts.orgName),
    replyTo: opts.replyTo || undefined,
  });
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}
