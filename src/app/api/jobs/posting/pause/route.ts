import { db } from "@/db/runtime";
import { env } from "@/env";
import { handleJobRequest } from "@/jobs/jobRequest";
import { runPostingSwitch } from "@/jobs/postingSwitchJob";

// Turns new posts off without a deploy (#213), called by hand from .github/workflows/posting.yml.
// Same guard as every route under /api/jobs (#210): the bearer secret, and nothing is read or
// written before it is checked. There is no body to validate: the path names the action. A
// database error throws, the route answers 500, and the workflow run fails. A POST handler is
// never cached.
export async function POST(request: Request) {
  const { status, body } = await handleJobRequest({
    authorization: request.headers.get("authorization"),
    secret: env().JOBS_SECRET,
    run: () => runPostingSwitch({ db: db(), paused: true, now: new Date() }),
  });
  return Response.json(body, { status });
}
