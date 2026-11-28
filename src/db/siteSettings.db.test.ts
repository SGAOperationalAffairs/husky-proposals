import { expect, it } from "vitest";
import { describeWithDatabase, withRollback } from "@/db/testing/database";
import { readPostingPaused, setPostingPaused } from "./siteSettings";

// The site-wide posting switch against Postgres (#213), inside a rolled-back transaction.
const START = new Date("2026-11-24T15:00:00.000Z");
const LATER = new Date("2026-11-24T16:00:00.000Z");

describeWithDatabase("site settings (#213)", () => {
  it("the migration inserts the one row, and posting is open by default", async () => {
    await withRollback(async (tx) => {
      expect(await tx.siteSetting.count()).toBe(1);
      expect(await readPostingPaused(tx)).toBe(false);
    });
  });

  it("only one row can exist", async () => {
    await withRollback(async (tx) => {
      await expect(tx.siteSetting.create({ data: { id: 2 } })).rejects.toThrow();
    });
  });

  it("pausing and resuming flips the read, and the pause keeps its first time", async () => {
    await withRollback(async (tx) => {
      expect(await setPostingPaused(tx, true, START)).toEqual({
        postingPaused: true,
        pausedAt: START.toISOString(),
      });
      expect(await readPostingPaused(tx)).toBe(true);

      // A second pause is a no-op: the time shown is when posting stopped.
      expect(await setPostingPaused(tx, true, LATER)).toEqual({
        postingPaused: true,
        pausedAt: START.toISOString(),
      });

      expect(await setPostingPaused(tx, false, LATER)).toEqual({ postingPaused: false, pausedAt: null });
      expect(await readPostingPaused(tx)).toBe(false);
    });
  });
});
