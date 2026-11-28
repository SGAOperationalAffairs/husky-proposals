// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { applySavedTaps, type TapStore } from "./applySavedTaps";
import { loadTaps, restoreTap, saveTap, forgetTap, type SavedTap } from "./savedTaps";

// Applying taps saved while signed out, at most once each (#102).
const NOW = new Date("2026-11-20T15:00:00.000Z");
const store: TapStore = { load: loadTaps, take: forgetTap, put: restoreTap };
const SAVED_AT = "2026-11-20T14:00:00.000Z";
const support131: SavedTap = { kind: "support", number: 131, savedAt: SAVED_AT };

afterEach(() => sessionStorage.clear());

describe("applySavedTaps (#102)", () => {
  it("applies a saved tap once and leaves storage empty", async () => {
    restoreTap(support131);
    const run = vi.fn().mockResolvedValue({ ok: true });
    expect(await applySavedTaps(store, run, NOW)).toEqual([{ status: "applied", tap: support131 }]);
    expect(loadTaps(NOW)).toEqual([]);
    expect(run).toHaveBeenCalledTimes(1);

    expect(await applySavedTaps(store, run, NOW)).toEqual([]);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("runs each tap once when two calls overlap, and both get the same outcomes", async () => {
    restoreTap(support131);
    let finish: (value: unknown) => void = () => undefined;
    const run = vi.fn().mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const first = applySavedTaps(store, run, NOW);
    const second = applySavedTaps(store, run, NOW);
    finish({ ok: true });
    expect(await first).toEqual([{ status: "applied", tap: support131 }]);
    expect(await second).toEqual(await first);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("takes the tap out of storage before the call, so nothing else can pick it up", async () => {
    restoreTap(support131);
    let heldWhileRunning: SavedTap[] | undefined;
    const run = vi.fn().mockImplementation(async () => {
      heldWhileRunning = loadTaps(NOW);
      return { ok: true };
    });
    await applySavedTaps(store, run, NOW);
    expect(heldWhileRunning).toEqual([]);
  });

  it.each(["rate_limited", "cross_origin", "unexpected", "signed_out"])(
    "keeps the tap on %s, with its first save time, and stops",
    async (code) => {
      restoreTap(support131);
      saveTap("participate", 140, NOW);
      const run = vi.fn().mockResolvedValue({ ok: false, error: { code } });
      const outcomes = await applySavedTaps(store, run, NOW);
      expect(outcomes).toEqual([{ status: "kept", tap: support131 }]);
      expect(run).toHaveBeenCalledTimes(1);
      expect(loadTaps(NOW)).toContainEqual(support131);
      expect(loadTaps(NOW)).toHaveLength(2);
    },
  );

  it("keeps the tap and stops when the call throws", async () => {
    restoreTap(support131);
    saveTap("participate", 140, NOW);
    const run = vi.fn().mockRejectedValue(new Error("network"));
    const outcomes = await applySavedTaps(store, run, NOW);
    expect(outcomes).toEqual([{ status: "kept", tap: support131 }]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(loadTaps(NOW)).toContainEqual(support131);
  });

  it.each(["closed", "not_found", "invalid", "not_allowed"])(
    "drops the tap on %s and still runs the next one",
    async (code) => {
      restoreTap(support131);
      saveTap("participate", 140, NOW);
      const run = vi
        .fn()
        .mockResolvedValueOnce({ ok: false, error: { code } })
        .mockResolvedValueOnce({ ok: true });
      const outcomes = await applySavedTaps(store, run, NOW);
      expect(outcomes).toEqual([
        { status: "dropped", tap: support131, code },
        { status: "applied", tap: { kind: "participate", number: 140, savedAt: NOW.toISOString() } },
      ]);
      expect(loadTaps(NOW)).toEqual([]);
    },
  );

  it("runs taps in the order they were saved", async () => {
    saveTap("support", 140, NOW);
    saveTap("participate", 131, NOW);
    const run = vi.fn().mockResolvedValue({ ok: true });
    await applySavedTaps(store, run, NOW);
    expect(run.mock.calls.map(([tap]) => `${tap.kind}-${tap.number}`)).toEqual([
      "support-140",
      "participate-131",
    ]);
  });
});
