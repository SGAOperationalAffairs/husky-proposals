import { db } from "@/db/runtime";
import { env } from "@/env";
import { handleJobRequest } from "@/jobs/jobRequest";
import { runPostingSwitch } from "@/jobs/postingSwitchJob";

// Turns new posts back on (#213), the other half of ../pause. Same guard and same answer.
export async function POST(request: Request) {
  const { status, body } = await handleJobRequest({
    authorization: request.headers.get("authorization"),
    secret: env().JOBS_SECRET,
    run: () => runPostingSwitch({ db: db(), paused: false, now: new Date() }),
  });
  return Response.json(body, { status });
}
