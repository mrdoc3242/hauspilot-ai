// Minimal stand-in for the Anthropic Messages API and Resend, used ONLY in automated tests to exercise
// the assistant's tool loop without an API key. It decides which tool to call from keywords.
const http = require("http");
const PORT = +(process.env.MOCK_PORT ?? 4010);
const log = [];
const emails = [];
function reply(res, content, stop_reason) {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ id: "msg_mock_" + Date.now(), type: "message", role: "assistant", model: "mock", content, stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
}
const tool = (name, input) => ({ type: "tool_use", id: "toolu_" + Math.random().toString(36).slice(2), name, input });
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    // Resend stand-in (RESEND_BASE_URL=http://127.0.0.1:4010)
    if (req.method === "POST" && req.url.startsWith("/emails")) {
      const e = JSON.parse(body); emails.push(e);
      if (String(e.to).includes("fail@")) { res.writeHead(422, { "content-type": "application/json" }); return res.end(JSON.stringify({ name: "validation_error", message: "Mock rejection", statusCode: 422 })); }
      res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ id: "mock_email_" + emails.length }));
    }
    if (req.url === "/_emails") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify(emails)); }
    if (!req.url.includes("/v1/messages")) { res.writeHead(404); return res.end(); }
    const p = JSON.parse(body);
    log.push({ tools: p.tools?.map((t) => t.name), n: p.messages.length });
    const firstUser = typeof p.messages[0].content === "string" ? p.messages[0].content : JSON.stringify(p.messages[0].content);
    const userText = [...p.messages].reverse().find((m) => m.role === "user" && typeof m.content === "string")?.content ?? "";
    const last = p.messages[p.messages.length - 1];
    const results = Array.isArray(last.content) ? last.content.filter((b) => b.type === "tool_result") : [];
    if (!results.length) {
      if (/bezahlt|unpaid/i.test(userText)) return reply(res, [tool("list_payments", { filter: "unpaid" })], "tool_use");
      if (/Aufgabe|task/i.test(userText) || /Nachricht|message/i.test(userText)) return reply(res, [tool("search_tenants", { query: "Mustermann" })], "tool_use");
      if (/andere|other org/i.test(userText)) return reply(res, [tool("search_tenants", { query: "" })], "tool_use");
      return reply(res, [{ type: "text", text: "Dazu liegen mir keine Daten vor." }], "end_turn");
    }
    const text = typeof results[0].content === "string" ? results[0].content : results[0].content.map((c) => c.text).join("");
    let data; try { data = JSON.parse(text); } catch { data = null; }
    if (data?.tenants && /Aufgabe|task/i.test(userText)) {
      return reply(res, [tool("propose_task", { title: "Zählerstand ablesen", description: "Bei " + data.tenants[0].name, due_date: "2026-12-05", priority: "medium", tenant_id: data.tenants[0].tenant_id, property_id: null })], "tool_use");
    }
    if (data?.tenants && /Nachricht|message/i.test(userText)) {
      return reply(res, [tool("draft_message", { tenant_id: data.tenants[0].tenant_id, subject: "Offene Miete", body: "Sehr geehrter Herr Mustermann,\n\nbitte begleichen Sie den offenen Betrag von " + data.tenants[0].open_balance_eur + " €.", category: "payment" })], "tool_use");
    }
    if (data?.payments) return reply(res, [{ type: "text", text: `Es gibt **${data.count}** offene Zahlungen:\n\n| Mieter | Monat | Offen |\n|---|---|---|\n` + data.payments.map((x) => `| ${x.tenant} | ${x.month} | ${x.outstanding_eur} € |`).join("\n") }], "end_turn");
    if (data?.tenants) return reply(res, [{ type: "text", text: "TENANTS:" + data.tenants.map((t) => t.name).join(",") }], "end_turn");
    return reply(res, [{ type: "text", text: "Vorschlag erstellt: " + text }], "end_turn");
  });
}).listen(PORT, () => console.log("mock anthropic on", PORT));
