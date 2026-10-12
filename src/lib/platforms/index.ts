import type { Platform } from "../db/schema";
import { google } from "./google";
import { meta } from "./meta";
import { snapchat } from "./snapchat";
import { tiktok } from "./tiktok";
import type { Connector } from "./types";

export const connectors: Record<Platform, Connector> = { meta, google, tiktok, snapchat };

export const PLATFORM_LABELS: Record<Platform, string> = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
  snapchat: "Snapchat",
};
