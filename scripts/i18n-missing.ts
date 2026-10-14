// Lists t("…") strings that have no Arabic translation yet, grouped by the
// dictionary file they belong in. Usage: npx tsx scripts/i18n-missing.ts [group] [--json]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { AR } from "../src/lib/i18n/ar";

const ROOT = join(__dirname, "..");
const SRC = join(ROOT, "src");

// Which dictionary each source file's strings go in (first match wins).
const GROUPS: [string, RegExp][] = [
  ["widgets", /^(components\/(Report|Kpis|Overview|Insights|PacingCard|BudgetPlanner|PerformanceChart|DataTable|FilterBar)\.tsx|lib\/(insights|attention|planner|events)\.ts)$/],
  ["customize", /^(components\/(CustomizePanel|CustomizeButton|DesignPicker|PersonalDesign|StyleOptions|Tabs|ClientTools|WhatsAppShare|AnalystPanel|InstallApp|TvRotator)\.tsx|lib\/(layout|branding)\.ts)$/],
  ["pages2", /^app\/(app\/(connections|manual|sync|team|settings|account|welcome)\/|tv\/)/],
  ["public", /^(app\/(page\.tsx|login\/|signup\/|privacy\/|terms\/|data-deletion\/|lang-actions\.ts)|components\/(PublicChrome|Legal)\.tsx|app\/app\/actions\.ts)/],
  ["pages1", /^app\/app\/(page\.tsx|details\/|clients\/|profit\/|invoices\/|alerts\/)/],
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|jsx?)$/.test(f) ? [p] : [];
  });
}

// t("…"), allowing escapes and line breaks between t( and the string.
const CALL = /\bt\(\s*("(?:[^"\\\n]|\\.)*")/g;

const byGroup = new Map<string, Map<string, string[]>>();
for (const file of walk(SRC)) {
  const rel = relative(SRC, file);
  if (rel.startsWith("lib/i18n/")) continue;
  const group = GROUPS.find(([, re]) => re.test(rel))?.[0] ?? "other";
  for (const m of readFileSync(file, "utf8").matchAll(CALL)) {
    const key: string = JSON.parse(m[1]);
    if (key in AR) continue;
    const g = byGroup.get(group) ?? new Map<string, string[]>();
    g.set(key, [...(g.get(key) ?? []), rel]);
    byGroup.set(group, g);
  }
}

const only = process.argv.slice(2).find((a) => !a.startsWith("--"));
const json = process.argv.includes("--json");
for (const [group, keys] of byGroup) {
  if (only && group !== only) continue;
  if (json) {
    console.log(JSON.stringify(Object.fromEntries([...keys].map(([k, files]) => [k, [...new Set(files)]])), null, 1));
    continue;
  }
  console.log(`\n## ${group}: ${keys.size} missing`);
  if (only) for (const [k, files] of keys) console.log(`${JSON.stringify(k)}  ← ${[...new Set(files)].join(", ")}`);
}
