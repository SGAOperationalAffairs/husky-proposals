import { getSession } from "@/auth/session";
import { db } from "@/db/runtime";
import { viewerTaps } from "@/db/viewerTaps";
import { env } from "@/env";
import { viewerTapsFor, type ViewerTaps } from "./viewerTaps";

// The viewer's own taps for a page (#102). Never cached: getSession() reads cookies, which
// Next refuses inside `use cache`, so this is called next to the cached reads (listWall,
// getIdea), never inside them. Call it inside <Suspense>.
//
// A failed read never hides the ideas: it falls back to a signed-out, live viewer, so the
// page still renders and a tap still calls its action, which knows the real session (#102).
export async function loadViewerTaps(number?: number): Promise<ViewerTaps> {
  try {
    return await viewerTapsFor(env(), await getSession(), (userId) => viewerTaps(db(), userId, number));
  } catch (thrown) {
    console.error("viewer taps read failed", thrown);
    return { live: true, signedIn: false, supported: [], participating: [] };
  }
}
