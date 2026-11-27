// Multi-tenant isolation: user B must not read or modify anything of user A, through the
// public REST API with B's own access token (the same path any client could use).
const { execSync } = require("child_process");
const fs = require("fs");
const SB = "http://127.0.0.1:54321";
const anon = execSync("grep NEXT_PUBLIC_SUPABASE_ANON_KEY .env.local | cut -d= -f2").toString().trim();
const H = (tok) => ({ apikey: anon, Authorization: `Bearer ${tok}`, "content-type": "application/json", Prefer: "return=representation" });
let failures = 0;
const check = (name, ok, info = "") => { console.log(ok ? "✓" : "✗", name, ok ? "" : info); if (!ok) failures++; };
async function signup(email) {
  const r = await fetch(`${SB}/auth/v1/signup`, { method: "POST", headers: { apikey: anon, "content-type": "application/json" }, body: JSON.stringify({ email, password: "Passwort123!", data: { full_name: email.split("@")[0], company_name: "Org " + email } }) }).then((x) => x.json());
  return { token: r.access_token, id: r.user.id };
}
const rest = (tok, path, init = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { ...H(tok), ...(init.headers ?? {}) } }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
(async () => {
  const A = await signup(`rlsA${Date.now()}@test.local`);
  const B = await signup(`rlsB${Date.now()}@test.local`);
  const orgA = (await rest(A.token, "organization_members?select=organization_id")).body[0].organization_id;
  const orgB = (await rest(B.token, "organization_members?select=organization_id")).body[0].organization_id;
  const prop = (await rest(A.token, "properties", { method: "POST", body: JSON.stringify({ organization_id: orgA, name: "A-Haus", address: "Weg 1", city: "Wien", postal_code: "1010", country: "AT", property_type: "multi_family" }) })).body[0];
  const apt = (await rest(A.token, "apartments", { method: "POST", body: JSON.stringify({ organization_id: orgA, property_id: prop.id, unit_number: "1", monthly_rent: 500, operating_costs: 100, status: "vacant" }) })).body[0];
  const ten = (await rest(A.token, "tenants", { method: "POST", body: JSON.stringify({ organization_id: orgA, first_name: "Geheim", last_name: "Mieter" }) })).body[0];
  check("A created own data", prop?.id && apt?.id && ten?.id);
  const pdf = fs.readFileSync("e2e/fixtures-invoice.pdf");
  const path = `${orgA}/invoice/secret.pdf`;
  const up = await fetch(`${SB}/storage/v1/object/documents/${path}`, { method: "POST", headers: { apikey: anon, Authorization: `Bearer ${A.token}`, "content-type": "application/pdf" }, body: pdf });
  check("A uploads to own folder", up.status === 200, up.status);

  for (const t of ["organizations", "properties", "apartments", "tenants", "leases", "payments", "documents", "messages", "conversations", "notifications", "activity_log", "subscriptions", "maintenance_requests", "tasks", "bank_transactions", "contractors", "payment_records"]) {
    const r = await rest(B.token, `${t}?select=*&${t === "organizations" ? "id" : "organization_id"}=eq.${orgA}`);
    check(`B cannot read A's ${t}`, r.status === 200 && Array.isArray(r.body) && r.body.length === 0, r.status + " " + JSON.stringify(r.body).slice(0, 120));
  }
  let r = await rest(B.token, `properties?id=eq.${prop.id}`, { method: "PATCH", body: JSON.stringify({ name: "hacked" }) });
  check("B cannot update A's property", Array.isArray(r.body) && r.body.length === 0, JSON.stringify(r.body));
  r = await rest(B.token, `tenants?id=eq.${ten.id}`, { method: "DELETE" });
  check("B cannot delete A's tenant", Array.isArray(r.body) && r.body.length === 0);
  r = await rest(B.token, "apartments", { method: "POST", body: JSON.stringify({ organization_id: orgA, property_id: prop.id, unit_number: "X", monthly_rent: 1, operating_costs: 0, status: "vacant" }) });
  check("B cannot insert into A's org", r.status >= 400, r.status);
  r = await rest(B.token, "apartments", { method: "POST", body: JSON.stringify({ organization_id: orgB, property_id: prop.id, unit_number: "X", monthly_rent: 1, operating_costs: 0, status: "vacant" }) });
  check("B cannot attach to A's property from own org (composite FK)", r.status >= 400, r.status);
  r = await rest(B.token, "organization_members", { method: "POST", body: JSON.stringify({ organization_id: orgA, user_id: B.id, role: "owner" }) });
  check("B cannot join A's org", r.status >= 400, r.status);
  r = await rest(B.token, "rpc/generate_payments_for_month", { method: "POST", body: JSON.stringify({ p_org: orgA, p_month: "2026-11-01" }) });
  check("B's RPC for A's org affects nothing", r.body === 0 || r.status >= 400, JSON.stringify(r.body));
  r = await rest(B.token, "rpc/run_daily_jobs", { method: "POST", body: "{}" });
  check("B cannot run daily jobs", r.status >= 400, r.status);
  r = await rest(B.token, "rpc/org_member_directory", { method: "POST", body: JSON.stringify({ p_org: orgA }) });
  check("B cannot list A's members", Array.isArray(r.body) && r.body.length === 0, JSON.stringify(r.body));
  r = await rest(B.token, `organizations?id=eq.${orgB}`, { method: "PATCH", body: JSON.stringify({ is_demo: true }) });
  check("B cannot flag own org as demo (no billing bypass)", r.status >= 400, r.status);
  const dl = await fetch(`${SB}/storage/v1/object/documents/${path}`, { headers: { apikey: anon, Authorization: `Bearer ${B.token}` } });
  check("B cannot download A's file", dl.status >= 400, dl.status);
  const sign = await fetch(`${SB}/storage/v1/object/sign/documents/${path}`, { method: "POST", headers: { apikey: anon, Authorization: `Bearer ${B.token}`, "content-type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }) });
  check("B cannot sign A's file", sign.status >= 400, sign.status);
  const upB = await fetch(`${SB}/storage/v1/object/documents/${orgA}/invoice/evil.pdf`, { method: "POST", headers: { apikey: anon, Authorization: `Bearer ${B.token}`, "content-type": "application/pdf" }, body: pdf });
  check("B cannot upload into A's folder", upB.status >= 400, upB.status);
  const anonRead = await rest(anon, `tenants?select=*`);
  check("anonymous cannot read tenants", Array.isArray(anonRead.body) ? anonRead.body.length === 0 : true);
  console.log(failures ? `${failures} FAILED` : "all isolation checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
