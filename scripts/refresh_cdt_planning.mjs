#!/usr/bin/env node
// Extrait le planning + état du cahier de textes (J-7 → J+14) du compte enseignant
// via le MCP ÉcoleDirecte (stdio) et écrit /opt/data/cache/cdt_planning_cache.json
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { writeFileSync } from "fs";

// accountId configurable: ECOLEDIRECTE_ACCOUNT_ID (default 102)
const OUT = process.env.CDT_CACHE_OUT || "cdt_planning_cache.json";
const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const shift = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d); };
const from = shift(-7), to = shift(14);

const transport = new StdioClientTransport({
  command: "node",
  args: ["/opt/data/tools/EcoleDirecteMCP/dist/index.js"],
  env: { PATH: process.env.PATH, HOME: process.env.HOME, ECOLEDIRECTE_ENABLE_WRITES: "0", LOG_LEVEL: "warn" },
});
const client = new Client({ name: "cdt-cache", version: "0" });
await client.connect(transport);

const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  const text = typeof r.content?.[0]?.text === "string" ? r.content[0].text : "";
  const start = Math.min(...["{", "["].map((c) => { const i = text.indexOf(c); return i === -1 ? Infinity : i; }));
  return start === Infinity ? null : JSON.parse(text.slice(start));
};

const accountId = Number(process.env.ECOLEDIRECTE_ACCOUNT_ID || "102");
const read = await call("get_teacher_cahier_de_textes",
  { dateDebut: from, dateFin: to, accountId });

const slots = (read?.data?.slots ?? read?.slots ?? []).map((s) => ({
  date: s.date, startTime: s.startDate, endTime: s.endDate,
  entityCode: s.entityCode, entityLabel: s.entityLabel, entityType: s.entityType,
  entityId: s.entityId, courseId: s.courseId, cahierId: s.cahierId ?? null,
  subjectCode: s.subjectCode, room: s.room,
  hasHomework: s.hasHomework ?? false, hasLessonContent: s.hasLessonContent ?? false,
  interrogation: s.interrogation ?? false,
}));

const out = {
  generated_at: new Date().toISOString(), window: { from, to },
  accountId, slot_count: slots.length, slots,
};
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`OK: ${slots.length} créneaux ${from} → ${to} → ${OUT}`);
await client.close();