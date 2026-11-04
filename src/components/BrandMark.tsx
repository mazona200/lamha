// The product's mark (a prism splitting light into rays) where the old letter tile used to be.
// A plain <img>: it is a small static file from /public, and sits in server and client trees alike.
export function BrandMark({ size, className = "" }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`brand-mark ${className}`.trim()} src="/logo-mark.png" alt="" width={size ?? 30} height={size ?? 30} style={size ? { width: size, height: size } : undefined} />
  );
}
