import { env } from "@/env";
import { handleJobRequest } from "@/jobs/jobRequest";

// Follower email is paused for the beta (#310): the provider's daily cap is the reason
// (#313), and follower updates show on the site. The route keeps its guard so a stray call
// is still refused, but it queues nothing and reads no database. To turn the digest back on,
// restore the `queueDigests` transaction call (see git history for #212) and add a workflow
// that calls this route once a day.
//
// Same guard as every scheduled route (#210): the bearer secret, checked before anything
// else. A POST handler is never cached.
export async function POST(request: Request) {
  const { status, body } = await handleJobRequest({
    authorization: request.headers.get("authorization"),
    secret: env().JOBS_SECRET,
    run: async () => ({ paused: true, queued: 0 }),
  });
  return Response.json(body, { status });
}
