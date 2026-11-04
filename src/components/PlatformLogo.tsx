import type { StoreKind } from "@/lib/db";
import type { Source } from "@/lib/db/schema";
import { SourceIcon } from "@/lib/sources";

// Each connection's own logo for the Connections cards. Meta, Google Ads, TikTok
// and Snapchat keep their vector marks (SourceIcon); the rest use the brand's
// own logo file from /public/brands, used only to name the platform being connected.
// `pad`: a mark on a transparent background, shown on a white tile. `bare`: a round logo that
// is its own shape (WooCommerce), shown without a tile.
const LOGO: Record<string, { src: string; pad?: boolean; bare?: boolean }> = {
  amazon: { src: "/brands/amazon.png" },
  talabat: { src: "/brands/talabat.png" },
  hungerstation: { src: "/brands/hungerstation.png" },
  noonminutes: { src: "/brands/noon.png" },
  shopify: { src: "/brands/shopify.svg", pad: true },
  woocommerce: { src: "/brands/woocommerce.png", bare: true },
  salla: { src: "/brands/salla.png" },
  zid: { src: "/brands/zid.svg" },
};

export function PlatformLogo({ id, size = 40, label }: { id: Source | StoreKind; size?: number; label?: string }) {
  const logo = LOGO[id];
  if (!logo) return <SourceIcon s={id as Source} tile size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`brand-tile${logo.pad ? " pad" : ""}${logo.bare ? " bare" : ""}`} src={logo.src} alt={label ?? ""} width={size} height={size} style={{ width: size, height: size }} />
  );
}
