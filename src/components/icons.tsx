// Minimal stroke icon set (24px grid, 1.8 stroke), inherits currentColor.
type P = { className?: string };
const I = ({ d, className }: { d: React.ReactNode } & P) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

export const IconHome = (p: P) => <I {...p} d={<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></>} />;
export const IconUsers = (p: P) => <I {...p} d={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7" /><path d="M18 14a6.5 6.5 0 0 1 3.5 6" /></>} />;
export const IconReceipt = (p: P) => <I {...p} d={<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>} />;
export const IconList = (p: P) => <I {...p} d={<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>} />;
export const IconLayers = (p: P) => <I {...p} d={<><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>} />;
export const IconPlug = (p: P) => <I {...p} d={<><path d="M9 3v5M15 3v5" /><path d="M6 8h12v3a6 6 0 0 1-12 0V8Z" /><path d="M12 17v4" /></>} />;
export const IconEdit = (p: P) => <I {...p} d={<><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></>} />;
export const IconRefresh = (p: P) => <I {...p} d={<><path d="M20 11a8 8 0 0 0-14.6-4.5L3 9" /><path d="M3 4v5h5" /><path d="M4 13a8 8 0 0 0 14.6 4.5L21 15" /><path d="M21 20v-5h-5" /></>} />;
export const IconSettings = (p: P) => <I {...p} d={<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>} />;
export const IconShield = (p: P) => <I {...p} d={<><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" /></>} />;
export const IconLogout = (p: P) => <I {...p} d={<><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></>} />;
export const IconMenu = (p: P) => <I {...p} d={<><path d="M4 6h16M4 12h16M4 18h16" /></>} />;
export const IconDownload = (p: P) => <I {...p} d={<><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></>} />;
export const IconUpload = (p: P) => <I {...p} d={<><path d="M12 20V9" /><path d="m7 14 5-5 5 5" /><path d="M5 4h14" /></>} />;
export const IconCalendar = (p: P) => <I {...p} d={<><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>} />;
export const IconFilter = (p: P) => <I {...p} d={<><path d="M4 5h16l-6 7.5V19l-4 1.5v-8L4 5Z" /></>} />;
export const IconChevron = (p: P) => <I {...p} d={<path d="m6 9 6 6 6-6" />} />;
export const IconPlus = (p: P) => <I {...p} d={<path d="M12 5v14M5 12h14" />} />;
export const IconSearch = (p: P) => <I {...p} d={<><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>} />;
export const IconChart = (p: P) => <I {...p} d={<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>} />;
export const IconBolt = (p: P) => <I {...p} d={<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />} />;
export const IconGlobe = (p: P) => <I {...p} d={<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>} />;
export const IconLock = (p: P) => <I {...p} d={<><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" /></>} />;
export const IconTrash = (p: P) => <I {...p} d={<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>} />;
// Navigation icons: one per page so no two sidebar links look alike.
export const IconUserCircle = (p: P) => <I {...p} d={<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3" /><path d="M6.5 18.5a6.5 6.5 0 0 1 11 0" /></>} />;
export const IconImage = (p: P) => <I {...p} d={<><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="9.5" r="1.6" /><path d="m4 17 5-5 4 4 2.5-2.5L20 18" /></>} />;
export const IconSliders = (p: P) => <I {...p} d={<><path d="M5 4v16M12 4v16M19 4v16" /><circle cx="5" cy="14" r="2" /><circle cx="12" cy="8" r="2" /><circle cx="19" cy="16" r="2" /></>} />;
export const IconCoins = (p: P) => <I {...p} d={<><ellipse cx="9" cy="7" rx="5.5" ry="2.5" /><path d="M3.5 7v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V7" /><path d="M9.5 16.4c.8.1 1.6.1 2.5.1 3 0 5.5-1.1 5.5-2.5" /><path d="M14.5 11.6c1.6.4 3 1.2 3 2.4v3.5c0 1.4-2.5 2.5-5.5 2.5s-5.5-1.1-5.5-2.5V16" /></>} />;
export const IconStore = (p: P) => <I {...p} d={<><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12.5V20h13v-7.5" /><path d="M10 20v-4.5h4V20" /></>} />;
export const IconFile = (p: P) => <I {...p} d={<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /><path d="M10 13h6M10 17h4" /></>} />;
export const IconCheckBadge = (p: P) => <I {...p} d={<><path d="M12 3 14.4 5l3.1-.3.6 3.1 2.6 1.8-1.3 2.9 1.3 2.9-2.6 1.8-.6 3.1-3.1-.3L12 21l-2.4-2-3.1.3-.6-3.1-2.6-1.8L4.6 12l-1.3-2.9 2.6-1.8.6-3.1 3.1.3z" /><path d="m8.8 12 2.2 2.2 4.2-4.4" /></>} />;
export const IconScooter = (p: P) => <I {...p} d={<><circle cx="6" cy="17" r="2.5" /><circle cx="18" cy="17" r="2.5" /><path d="M8.5 17h7l-2-8H17" /><path d="M13.5 9 11 13H4.5" /><path d="M15 5h2.5" /></>} />;
export const IconTarget = (p: P) => <I {...p} d={<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>} />;
