import type { VercelConfig } from "@vercel/config/v1";

export const config: VercelConfig = {
  framework: "nextjs",
  // Hobby plan allows one run per day. 04:00 UTC = 06:00/07:00 Cairo, so the
  // dashboard has yesterday's final numbers before the team starts work.
  crons: [{ path: "/api/cron/sync", schedule: "0 4 * * *" }],
};
