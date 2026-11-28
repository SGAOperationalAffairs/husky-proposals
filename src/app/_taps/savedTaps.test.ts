// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { DAY_MS } from "@/core/days";
import { forgetTap, loadTaps, restoreTap, saveTap, signInHref, takeTap } from "./savedTaps";

// Taps made while signed out, kept in the tab until the student is back (#102).
const NOW = new Date("2026-11-20T15:00:00.000Z");
const KEY = "husky-proposals:saved-taps";

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("saved taps (#102)", () => {
  it("round trips a tap", () => {
    saveTap("support", 131, NOW);
    expect(loadTaps(NOW)).toEqual([{ kind: "support", number: 131, savedAt: NOW.toISOString() }]);
  });

  it("keeps one entry when the same tap is saved twice", () => {
    saveTap("support", 131, NOW);
    saveTap("support", 131, new Date(NOW.getTime() + 1000));
    expect(loadTaps(NOW)).toHaveLength(1);
  });

  it("keeps a support and a participate on the same idea apart", () => {
    saveTap("support", 131, NOW);
    saveTap("participate", 131, NOW);
    expect(loadTaps(NOW).map((t) => t.kind)).toEqual(["support", "participate"]);
  });

  it("keeps the newest 20", () => {
    for (let n = 1; n <= 25; n += 1) saveTap("support", n, NOW);
    const numbers = loadTaps(NOW).map((t) => t.number);
    expect(numbers).toHaveLength(20);
    expect(numbers[0]).toBe(6);
    expect(numbers[19]).toBe(25);
  });

  it("drops an entry older than a day and keeps one just inside it", () => {
    saveTap("support", 131, new Date(NOW.getTime() - 25 * 60 * 60 * 1000));
    saveTap("support", 140, new Date(NOW.getTime() - DAY_MS + 1000));
    expect(loadTaps(NOW).map((t) => t.number)).toEqual([140]);
  });

  it("takes and forgets an entry", () => {
    saveTap("support", 131, NOW);
    saveTap("participate", 131, NOW);
    takeTap("support", 131);
    expect(loadTaps(NOW).map((t) => t.kind)).toEqual(["participate"]);
    forgetTap("participate", 131);
    expect(loadTaps(NOW)).toEqual([]);
  });

  it("puts a tap back with its original time", () => {
    const tap = { kind: "support" as const, number: 131, savedAt: NOW.toISOString() };
    restoreTap(tap);
    expect(loadTaps(NOW)).toEqual([tap]);
  });

  it("returns [] for bad JSON and for the wrong shape", () => {
    sessionStorage.setItem(KEY, "{nope");
    expect(loadTaps(NOW)).toEqual([]);
    sessionStorage.setItem(KEY, JSON.stringify([{ kind: "follow", number: 1, savedAt: NOW.toISOString() }]));
    expect(loadTaps(NOW)).toEqual([]);
    sessionStorage.setItem(KEY, JSON.stringify({ not: "an array" }));
    expect(loadTaps(NOW)).toEqual([]);
  });

  it("stays quiet when storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveTap("support", 131, NOW)).not.toThrow();
    expect(loadTaps(NOW)).toEqual([]);
    expect(() => takeTap("support", 131)).not.toThrow();
    expect(() => forgetTap("support", 131)).not.toThrow();
    expect(() => restoreTap({ kind: "support", number: 131, savedAt: NOW.toISOString() })).not.toThrow();
  });
});

describe("signInHref (#102)", () => {
  it("sends the student back to the same page and filters", () => {
    expect(signInHref("/", "?board=DAB")).toBe("/sign-in?next=%2F%3Fboard%3DDAB");
    expect(signInHref("/ideas/131", "")).toBe("/sign-in?next=%2Fideas%2F131");
  });
});
