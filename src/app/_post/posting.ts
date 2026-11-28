import { usesSampleIdeas } from "@/app/_ideas/source";
import { db } from "@/db/runtime";
import { readPostingPaused } from "@/db/siteSettings";
import { env } from "@/env";

// Whether SGA has turned off new posts, for the pages that show the form (#213). Never
// cached: the switch must take effect on the next request, and both callers already await
// connection(). Local runs and browser tests have no database (usesSampleIdeas), so db() is
// never touched there and posting is open. The server actions ask the store, not this.
export async function postingPausedNow(): Promise<boolean> {
  if (usesSampleIdeas(env())) return false;
  return readPostingPaused(db());
}
