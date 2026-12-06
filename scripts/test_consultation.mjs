// Test live des 4 outils Consultation via le serveur MCP (JSON-RPC brut).
import { spawn } from "node:child_process";

const child = spawn("node", ["dist/index.js"], {
  cwd: "/opt/data/tools/EcoleDirecteMCP",
  env: { ...process.env, HOME: "/opt/data" },
  stdio: ["pipe", "pipe", "inherit"],
});
let buf = ""; const pending = new Map(); let nextId = 1;
child.stdout.on("data", d => {
  buf += d.toString();
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
    if (!line) continue;
    try { const m = JSON.parse(line); if (m.id !== undefined && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } } catch {}
  }
});
const call = (name, args) => new Promise((res, rej) => {
  const id = nextId++;
  pending.set(id, res);
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } }) + "\n");
  setTimeout(() => rej(new Error("timeout " + name)), 120000);
});
await new Promise(r => {
  pending.set(1, r);
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "raw", version: "1" } } }) + "\n");
});
nextId = 2;
child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

const short = (r, n = 500) => (r.result?.content ?? []).map(c => c.text).join("\n").slice(0, n);

const teachers = await call("list_establishment_teachers", { name: "Witzel" });
console.log("== list_establishment_teachers (Witzel)\n", short(teachers, 400));

const classes = await call("list_establishment_classes", {});
const ct = (classes.result?.content ?? []).map(c => c.text).join("\n");
console.log("== list_establishment_classes\n", ct.slice(0, 300), "…", ct.length, "chars");

const groups = await call("list_establishment_groups", {});
console.log("== list_establishment_groups\n", short(groups, 300), "…");

const rooms = await call("list_teacher_rooms", {});
const rt = (rooms.result?.content ?? []).map(c => c.text).join("\n");
console.log("== list_teacher_rooms\n", rt.slice(0, 200), "…");

const edt = await call("get_establishment_emploi_du_temps", { entityType: "P", entityId: 104, dateDebut: "2026-12-07", dateFin: "2026-12-13" });
const et = (edt.result?.content ?? []).map(c => c.text).join("\n");
console.log("== get_establishment_emploi_du_temps P/104 (Witzel)\n", et.slice(0, 1200));
child.kill();
