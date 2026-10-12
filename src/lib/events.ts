// MENA marketing calendar shown on charts. Islamic dates come from the
// Umm al-Qura calendar via Intl, so Ramadan/Eid move correctly every year.
import { addDays } from "./config";

export type CalendarEvent = { key: string; label: string; from: string; to: string; kind: "season" | "day" };

const hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", timeZone: "UTC" });
function hijriOf(iso: string) {
  const parts = hijri.formatToParts(new Date(`${iso}T12:00:00Z`));
  return { month: Number(parts.find((p) => p.type === "month")?.value), day: Number(parts.find((p) => p.type === "day")?.value) };
}

// Fourth Friday of November (Black/White Friday).
function whiteFriday(year: number) {
  const d = new Date(Date.UTC(year, 10, 1));
  const firstFriday = 1 + ((5 - d.getUTCDay() + 7) % 7);
  return `${year}-11-${String(firstFriday + 21).padStart(2, "0")}`;
}

const FIXED: { md: string; label: string; days?: number }[] = [
  { md: "01-01", label: "New Year" },
  { md: "02-14", label: "Valentine’s Day" },
  { md: "02-22", label: "Saudi Founding Day" },
  { md: "03-21", label: "Mother’s Day (Egypt)" },
  { md: "09-23", label: "Saudi National Day" },
  { md: "11-11", label: "11.11 Sale" },
  { md: "12-02", label: "UAE National Day" },
  { md: "12-31", label: "New Year’s Eve" },
];

export function eventsBetween(from: string, to: string): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  // Islamic seasons: scan a little either side so a season that starts before
  // the range still shows its full span.
  const scanFrom = addDays(from, -40);
  const scanTo = addDays(to, 5);
  let ramadanStart: string | null = null;
  let prev = "";
  for (let d = scanFrom; d <= scanTo; d = addDays(d, 1)) {
    const h = hijriOf(d);
    if (h.month === 9 && !ramadanStart) ramadanStart = d;
    if (h.month !== 9 && ramadanStart) {
      out.push({ key: `ramadan-${ramadanStart}`, label: "Ramadan", from: ramadanStart, to: prev, kind: "season" });
      ramadanStart = null;
    }
    if (h.month === 10 && h.day === 1) out.push({ key: `fitr-${d}`, label: "Eid al-Fitr", from: d, to: addDays(d, 2), kind: "season" });
    if (h.month === 12 && h.day === 10) out.push({ key: `adha-${d}`, label: "Eid al-Adha", from: d, to: addDays(d, 3), kind: "season" });
    if (h.month === 1 && h.day === 1) out.push({ key: `hijri-ny-${d}`, label: "Islamic New Year", from: d, to: d, kind: "day" });
    prev = d;
  }
  if (ramadanStart) out.push({ key: `ramadan-${ramadanStart}`, label: "Ramadan", from: ramadanStart, to: prev, kind: "season" });

  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
    for (const f of FIXED) {
      const d = `${y}-${f.md}`;
      out.push({ key: `${f.md}-${y}`, label: f.label, from: d, to: d, kind: "day" });
    }
    const wf = whiteFriday(y);
    out.push({ key: `wf-${y}`, label: "White Friday", from: addDays(wf, -1), to: addDays(wf, 3), kind: "season" });
    // Egyptian school year starts around late September.
    out.push({ key: `school-${y}`, label: "Back to school", from: `${y}-09-15`, to: `${y}-10-05`, kind: "season" });
  }

  return out
    .filter((e) => e.to >= from && e.from <= to)
    .map((e) => ({ ...e, from: e.from < from ? from : e.from, to: e.to > to ? to : e.to }))
    .sort((a, b) => a.from.localeCompare(b.from));
}
