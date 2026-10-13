import type { Platform } from "../db/schema";
import { amazon } from "./amazon";
import { google } from "./google";
import { meta } from "./meta";
import { snapchat } from "./snapchat";
import { tiktok } from "./tiktok";
import type { Connector } from "./types";

export const connectors: Record<Platform, Connector> = { meta, google, tiktok, snapchat, amazon };

export const PLATFORM_LABELS: Record<Platform, string> = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
  snapchat: "Snapchat",
  amazon: "Amazon",
};
