import { usesSampleIdeas } from "@/app/_ideas/source";
import type { Session } from "@/auth/contract";
import type { Env } from "@/env";

// The viewer's own support and participation, for the pages' first paint (#102). Plain: the
// server wiring is loadViewerTaps. A visitor and sample mode (local and test runs with no
// database) never read. `live` says whether the buttons call the actions at all.
export type ViewerTaps = {
  live: boolean;
  signedIn: boolean;
  supported: number[];
  participating: number[];
};

export type OwnTaps = { supported: number[]; participating: number[] };

export async function viewerTapsFor(
  e: Pick<Env, "APP_ENV" | "DATABASE_URL">,
  session: Session | null,
  read: (userId: string) => Promise<OwnTaps>,
): Promise<ViewerTaps> {
  if (usesSampleIdeas(e))
    return { live: false, signedIn: session !== null, supported: [], participating: [] };
  if (!session) return { live: true, signedIn: false, supported: [], participating: [] };
  return { live: true, signedIn: true, ...(await read(session.user.id)) };
}
