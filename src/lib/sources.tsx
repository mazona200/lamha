import type { Source } from "./db/schema";

// Fixed order + fixed colour per source, so a source keeps its colour whatever
// is filtered (validated palette slots 1–5).
export const SOURCE_ORDER: Source[] = ["meta", "google", "tiktok", "snapchat", "amazon", "manual"];

export const SOURCE_LABEL: Record<Source, string> = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
  snapchat: "Snapchat",
  amazon: "Amazon",
  manual: "Manual",
};

export const SOURCE_COLOR: Record<Source, string> = {
  meta: "var(--meta)",
  google: "var(--google)",
  tiktok: "var(--tiktok)",
  snapchat: "var(--snapchat)",
  amazon: "var(--amazon)",
  manual: "var(--manual)",
};

export function SourceChip({ s }: { s: Source }) {
  return (
    <span className="chip">
      <i style={{ background: SOURCE_COLOR[s] }} />
      {SOURCE_LABEL[s]}
    </span>
  );
}
