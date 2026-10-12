import Link from "next/link";
import { BRAND } from "@/lib/config";

export function PublicHeader({ minimal = false }: { minimal?: boolean }) {
  return (
    <header className="public-nav">
      <Link href="/" className="brand" style={{ padding: 0 }}>
        <span className="brand-mark">{BRAND.name[0]}</span>
        <span className="brand-name">{BRAND.name}</span>
      </Link>
      {!minimal && (
        <nav aria-label="Account">
          <Link href="/login" className="btn ghost">Sign in</Link>
          <Link href="/signup" className="btn">Start free</Link>
        </nav>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="public-foot">
      <span>© {new Date().getFullYear()} {BRAND.company || BRAND.name}</span>
      <Link href="/privacy">Privacy</Link>
      <Link href="/terms">Terms</Link>
      <Link href="/data-deletion">Data deletion</Link>
      {BRAND.supportEmail && <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>}
    </footer>
  );
}
