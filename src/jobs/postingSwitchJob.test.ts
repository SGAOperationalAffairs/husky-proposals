import { describe, expect, it, vi } from "vitest";

// The posting switch job (#213): it passes the wanted state and the time to the setting's
// writer and answers what it stored. The writer has its own database test.
const setPostingPaused = vi.fn();
vi.mock("@/db/siteSettings", () => ({
  setPostingPaused: (...args: unknown[]) => setPostingPaused(...args),
}));

import { runPostingSwitch } from "./postingSwitchJob";

const NOW = new Date("2026-11-24T15:00:00.000Z");
const db = { siteSetting: {} } as Parameters<typeof runPostingSwitch>[0]["db"];

describe("runPostingSwitch (#213)", () => {
  it("pauses and answers the stored state", async () => {
    setPostingPaused.mockResolvedValue({ postingPaused: true, pausedAt: NOW.toISOString() });
    expect(await runPostingSwitch({ db, paused: true, now: NOW })).toEqual({
      postingPaused: true,
      pausedAt: NOW.toISOString(),
    });
    expect(setPostingPaused).toHaveBeenCalledWith(db, true, NOW);
  });

  it("resumes and answers the stored state", async () => {
    setPostingPaused.mockResolvedValue({ postingPaused: false, pausedAt: null });
    expect(await runPostingSwitch({ db, paused: false, now: NOW })).toEqual({
      postingPaused: false,
      pausedAt: null,
    });
    expect(setPostingPaused).toHaveBeenLastCalledWith(db, false, NOW);
  });
});
