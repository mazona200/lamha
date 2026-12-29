import { SITE } from "@/lib/config";

// The logo of whichever site this is (lib/config.ts SITE).
// A plain <img>: it is a small static file from /public, and sits in server and client trees alike.
export function BrandMark({ size, className = "" }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`brand-mark ${className}`.trim()} src={`${SITE.assets}/mark.png`} alt="" width={size ?? 30} height={size ?? 30} style={size ? { width: size, height: size } : undefined} />
  );
}
