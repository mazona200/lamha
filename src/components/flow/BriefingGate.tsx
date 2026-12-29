"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Brief } from "@/lib/briefing";
import { Briefing } from "./Briefing";

const SEEN = "briefing-seen";

// Opens the briefing on the first visit of the day. `always` (the Briefing
// page) opens it every time and goes back to Flow when it closes.
export function BriefingGate({ brief, always = false, home = "/app" }: { brief: Brief; always?: boolean; home?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(always);
  useEffect(() => {
    try {
      if (!always && localStorage.getItem(SEEN) !== brief.day) setOpen(true);
      localStorage.setItem(SEEN, brief.day);
    } catch {}
  }, [always, brief.day]);
  if (!open) return null;
  return <Briefing brief={brief} onClose={() => (always ? router.push(home) : setOpen(false))} />;
}
