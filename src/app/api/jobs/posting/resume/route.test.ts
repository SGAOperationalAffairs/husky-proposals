import { beforeEach, describe, expect, it, vi } from "vitest";

// The resume route's own checks (#213), the mirror of ../pause: no secret, no database.
const SECRET = "s".repeat(40);
let environment: { APP_ENV: string; DATABASE_URL?: string; JOBS_SECRET?: string };
const client = { marker: "client" };
const db = vi.fn(() => client);
const runPostingSwitch = vi.fn<
  (...args: unknown[]) => Promise<{ postingPaused: boolean; pausedAt: string | null }>
>(async () => ({ postingPaused: false, pausedAt: null }));

vi.mock("@/env", () => ({ env: () => environment }));
vi.mock("@/db/runtime", () => ({ db: () => db() }));
vi.mock("@/jobs/postingSwitchJob", () => ({
  runPostingSwitch: (...args: unknown[]) => runPostingSwitch(...args),
}));

const post = (headers: Record<string, string> = {}) =>
  new Request("https://proposals.example.com/api/jobs/posting/resume", { method: "POST", headers });
const authorized = { authorization: `Bearer ${SECRET}` };

describe("POST /api/jobs/posting/resume (#213)", () => {
  beforeEach(() => {
    environment = {
      APP_ENV: "dev",
      DATABASE_URL: "postgresql://user:pw@host-pooler.example.com/db",
      JOBS_SECRET: SECRET,
    };
    db.mockClear();
    runPostingSwitch.mockClear();
  });

  it("answers 401 with no header and never touches the database or the switch", async () => {
    const { POST } = await import("./route");
    const response = await POST(post());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ ok: false });
    expect(db).not.toHaveBeenCalled();
    expect(runPostingSwitch).not.toHaveBeenCalled();
  });

  it("answers 401 for a wrong bearer token and never calls the switch", async () => {
    const { POST } = await import("./route");
    const response = await POST(post({ authorization: `Bearer ${"x".repeat(40)}` }));
    expect(response.status).toBe(401);
    expect(db).not.toHaveBeenCalled();
    expect(runPostingSwitch).not.toHaveBeenCalled();
  });

  it("answers 503 when JOBS_SECRET is not set", async () => {
    environment.JOBS_SECRET = undefined;
    const { POST } = await import("./route");
    const response = await POST(post(authorized));
    expect(response.status).toBe(503);
    expect(runPostingSwitch).not.toHaveBeenCalled();
  });

  it("with the right secret resumes once and answers the stored state", async () => {
    const { POST } = await import("./route");
    const response = await POST(post(authorized));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, postingPaused: false, pausedAt: null });
    expect(runPostingSwitch).toHaveBeenCalledTimes(1);
    expect(runPostingSwitch).toHaveBeenCalledWith({ db: client, paused: false, now: expect.any(Date) });
  });
});
