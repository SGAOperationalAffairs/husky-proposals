import { getSession } from "@/auth/session";
import { db } from "@/db/runtime";
import { viewerTaps } from "@/db/viewerTaps";
import { env } from "@/env";
import { viewerTapsFor, type ViewerTaps } from "./viewerTaps";

// The viewer's own taps for a page (#102). Never cached: getSession() reads cookies, which
// Next refuses inside `use cache`, so this is called next to the cached reads (listWall,
// getIdea), never inside them. Call it inside <Suspense>.
export async function loadViewerTaps(number?: number): Promise<ViewerTaps> {
  return viewerTapsFor(env(), await getSession(), (userId) => viewerTaps(db(), userId, number));
}
