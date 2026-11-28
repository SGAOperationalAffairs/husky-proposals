import { describe, expect, it, vi } from "vitest";
import type { Session } from "@/auth/contract";
import { rolesFromPositions } from "@/core/positions";
import { viewerTapsFor } from "./viewerTaps";

// What the page knows about the viewer's own taps (#102). Only a live, signed-in viewer reads.
const session: Session = {
  user: { id: "student-1", email: "maya.test@example.com", name: "Maya Test" },
  positions: [],
  roles: rolesFromPositions([]),
};
const live = { APP_ENV: "dev", DATABASE_URL: "postgres://example" } as const;
const sample = { APP_ENV: "local", DATABASE_URL: undefined } as const;

describe("viewerTapsFor (#102)", () => {
  it("is not live in sample mode, and never reads", async () => {
    const read = vi.fn();
    expect(await viewerTapsFor(sample, session, read)).toEqual({
      live: false,
      signedIn: true,
      supported: [],
      participating: [],
    });
    expect(await viewerTapsFor(sample, null, read)).toMatchObject({ live: false, signedIn: false });
    expect(read).not.toHaveBeenCalled();
  });

  it("is live and signed out for a visitor, and never reads", async () => {
    const read = vi.fn();
    expect(await viewerTapsFor(live, null, read)).toEqual({
      live: true,
      signedIn: false,
      supported: [],
      participating: [],
    });
    expect(read).not.toHaveBeenCalled();
  });

  it("reads the signed-in student's own numbers", async () => {
    const read = vi.fn().mockResolvedValue({ supported: [131, 140], participating: [131] });
    expect(await viewerTapsFor(live, session, read)).toEqual({
      live: true,
      signedIn: true,
      supported: [131, 140],
      participating: [131],
    });
    expect(read).toHaveBeenCalledExactlyOnceWith("student-1");
  });
});
