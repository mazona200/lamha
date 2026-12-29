// Ad account names usually contain the client name plus platform/currency noise,
// e.g. "Rehana - Meta Ads (EGP)". Strip the noise and look for client keywords.

const NOISE = /\b(ads?|ad account|account|meta|facebook|fb|instagram|ig|google|tiktok|snap(chat)?|egp|usd|sar|aed|new|old|main|official)\b/g;

export function normalize(name: string) {
  return name
    .toLowerCase()
    .replace(/[_\-–|()[\].,]/g, " ")
    .replace(NOISE, " ")
    .replace(/[^a-z0-9؀-ۿ ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function keywordsFor(client: { name: string; matchKeywords: string }) {
  const words = [client.name, ...client.matchKeywords.split(",")].map(normalize).filter((w) => w.length >= 3);
  return [...new Set(words)];
}

export function matchClient<T extends { id: number; name: string; matchKeywords: string }>(accountName: string, clients: T[]): T | null {
  const n = ` ${normalize(accountName)} `;
  let best: { client: T; len: number } | null = null;
  for (const c of clients) {
    for (const k of keywordsFor(c)) {
      // Whole-word match, or a prefix match for longer keywords ("rehana" in "rehanastore").
      if (n.includes(` ${k} `) || (k.length >= 5 && n.includes(` ${k}`))) {
        if (!best || k.length > best.len) best = { client: c, len: k.length };
      }
    }
  }
  return best?.client ?? null;
}

export function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `client-${Date.now()}`
  );
}

// Display name for an auto-created client: the account name without the noise.
export function clientNameFrom(accountName: string) {
  const n = normalize(accountName);
  return n ? n.replace(/\b\w/g, (c) => c.toUpperCase()) : accountName;
}

// Whether a name typed to confirm something is the same name. Ignores case,
// extra spaces and the invisible direction marks that Arabic names from ad
// platforms often carry, which nobody can type.
export function sameName(a: string, b: string) {
  const clean = (x: string) => x.normalize("NFC").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
  return clean(a) !== "" && clean(a) === clean(b);
}
