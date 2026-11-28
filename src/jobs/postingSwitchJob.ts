import { setPostingPaused } from "@/db/siteSettings";

// Turns new posts off or on (#213), called by the pause and resume routes. No Next.js, like
// sendEmailJob.ts. Safe to run twice: pausing keeps the first pause's time, and resuming an
// open site changes nothing.
export function runPostingSwitch({
  db,
  paused,
  now,
}: {
  db: Parameters<typeof setPostingPaused>[0];
  paused: boolean;
  now: Date;
}) {
  return setPostingPaused(db, paused, now);
}
