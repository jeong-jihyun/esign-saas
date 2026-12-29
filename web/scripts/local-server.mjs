// 시험용 서버. 진짜 DB 규칙(Postgres + PostgREST)과 진짜 서버 코드(Deno)를 쓰고, 로그인과 파일함과 메일만 흉내 낸다.
// 필요: psql, PostgREST(PGRST), deno(DENO), 빈 Postgres(PG 주소). 메일은 GET /mail로 본다.
import http from "node:http"; import crypto from "node:crypto"; import fs from "node:fs"; import { spawn, execFileSync } from "node:child_process";
const PG = process.env.PG || "postgres://postgres@localhost:5499/postgres", SECRET = "local-test-secret-local-test-secret-00", part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
export const jwt = (x) => { const b = `${part({ alg: "HS256", typ: "JWT" })}.${part({ exp: 4102444800, ...x })}`; return `${b}.${crypto.createHmac("sha256", SECRET).update(b).digest("base64url")}`; };
export const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "sender@example.com", app_metadata: { provider: "google" }, user_metadata: { name: "시험 사용자" }, created_at: "2026-12-29T00:00:00Z" };
const anon = jwt({ role: "anon" }), service = jwt({ role: "service_role" });
export async function start() {
  const sql = (f) => execFileSync("psql", [PG, "-v", "ON_ERROR_STOP=1", "-q", ...f], { stdio: ["ignore", "ignore", "pipe"] });
  sql(["-c", "drop schema if exists auth, extensions, storage, public cascade; create schema public;"]); sql(["-f", "tests/stub.sql"]);
  for (const f of fs.readdirSync("supabase").filter((x) => /^\d+.*\.sql$/.test(x)).sort()) sql(["-f", "supabase/" + f]);
  sql(["-c", `insert into auth.users values ('${user.id}')`]);
  const dir = fs.mkdtempSync("/tmp/sainham-"), code = fs.readFileSync("supabase/functions/sainham/index.ts", "utf8"), swap = code.replace(/nodemailer\.createTransport\(\{.*?socketTimeout: 15000 \}\)/s, '({ sendMail: async (m: Row) => { const r = await fetch("http://localhost:54321/mail", { method: "POST", body: JSON.stringify(m) }); if (!r.ok) throw Object.assign(new Error("x"), { responseCode: 550 }); } })').replace("MAKER = SITE", 'MAKER = "http://localhost:3000"').replace("if (!awake()) return;", "").replace("Deno.serve(", "Deno.serve({ port: 8787 }, ");
  if (swap.length === code.length) throw new Error("메일 부분을 바꾸지 못함"); fs.writeFileSync(dir + "/index.ts", swap); fs.writeFileSync(dir + "/deno.json", '{"nodeModulesDir":"auto"}'); fs.writeFileSync(dir + "/pg.conf", `db-uri="${PG}"\ndb-schemas="public"\ndb-anon-role="anon"\njwt-secret="${SECRET}"\nserver-port=3101\n`);
  const kids = [spawn(process.env.PGRST || "postgrest", [dir + "/pg.conf"], { stdio: "ignore" }), spawn(process.env.DENO || "deno", ["run", "-A", "index.ts"], { cwd: dir, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, SUPABASE_URL: "http://localhost:54321", SUPABASE_SERVICE_ROLE_KEY: service, GMAIL_USER: "box@example.com", GMAIL_APP_PASSWORD: "x" } })];
  const api = { putFail: 0 }, files = new Map(), mails = [], flags = { mailDown: false, putDown: false }, cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
  const pass = async (q, r, to, body, extra = {}) => { const h = { ...q.headers, ...extra }; for (const k of ["host", "connection", "content-length", "accept-encoding", "transfer-encoding"]) delete h[k]; const x = await fetch(to, { method: q.method, headers: h, body: body.length ? body : undefined }); r.writeHead(x.status, { ...cors, "content-type": x.headers.get("content-type") ?? "application/json" }); r.end(Buffer.from(await x.arrayBuffer())); };
  const server = http.createServer(async (q, r) => { try {
    const u = new URL(q.url, "http://x"), p = u.pathname, chunks = []; for await (const c of q) chunks.push(c); const body = Buffer.concat(chunks), json = (x, s = 200) => { r.writeHead(s, { ...cors, "content-type": "application/json" }); r.end(JSON.stringify(x)); }, who = (q.headers.authorization ?? "").slice(7);
    if (q.method === "OPTIONS") return json({});
    if (p === "/mail") { if (q.method === "GET") return json(mails); if (flags.mailDown) return json({}, 500); mails.push(JSON.parse(body)); return json({}); }
    if (p.startsWith("/functions/v1/")) return await pass(q, r, "http://localhost:8787/", body, { "x-forwarded-for": "203.0.113.7" });
    if (p.startsWith("/rest/v1/")) return await pass(q, r, "http://localhost:3101" + p.slice(8) + u.search, body, { authorization: "Bearer " + (who.split(".").length === 3 ? who : anon) });
    if (p.startsWith("/auth/v1/admin/users/")) return json(user);
    if (p === "/auth/v1/user") { const x = who.split(".")[1]; return x && JSON.parse(Buffer.from(x, "base64url")).sub === user.id ? json(user) : json({ message: "no" }, 401); }
    if (p.startsWith("/storage/v1/")) {
      const k = decodeURIComponent(p.split("/sign-docs/")[1]?.split("?")[0] ?? "");
      if (p.includes("/object/list/")) return json([...files.keys()].map((n) => ({ name: n.split("/")[1], id: n })));
      if (p.includes("/object/upload/sign/") && q.method === "POST") return json({ url: `/object/upload/sign/sign-docs/${k}?token=t` });
      if (q.method === "PUT") { if (flags.putDown) { api.putFail++; return json({}, 500); } files.set(k, body); return json({ Key: k }); }
      if (p.includes("/object/sign/") && q.method === "POST") return json({ signedURL: `/object/sign/sign-docs/${k}?token=t` });
      if (q.method === "DELETE") { for (const x of JSON.parse(body).prefixes) files.delete(x); return json([]); }
      if (q.method === "POST") { const s = body.indexOf("%PDF"); files.set(k, body.subarray(s, body.lastIndexOf("%%EOF") + 5 + (body[body.lastIndexOf("%%EOF") + 5] === 10 ? 1 : 0))); return json({ Key: k, Id: "1" }); }
      if (!files.has(k)) return json({ message: "none" }, 404); r.writeHead(200, { ...cors, "content-type": "application/pdf", ...(p.includes("/object/sign/") && u.searchParams.has("download") && { "content-disposition": "attachment; filename=final.pdf" }) }); return r.end(files.get(k));
    }
    json({});
  } catch (e) { console.error(e); r.writeHead(500); r.end(); } }).listen(54321);
  for (let i = 0; i < 100; i++) { try { await fetch("http://localhost:3101/"); await fetch("http://localhost:8787/", { method: "OPTIONS" }); break; } catch { await new Promise((f) => setTimeout(f, 300)); } }
  return Object.assign(api, { files, mails, flags, sql: (x) => execFileSync("psql", [PG, "-tA", "-c", x], { encoding: "utf8" }).trim(), stop: () => { kids.forEach((k) => k.kill()); server.close(); server.closeAllConnections(); } });
}
