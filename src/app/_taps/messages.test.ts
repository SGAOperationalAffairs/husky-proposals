import { describe, expect, it } from "vitest";
import {
  PARTICIPATE_HINT,
  participateOffText,
  participateOnText,
  savedTapDroppedText,
  savedTapKeptText,
  SUPPORT_HINT,
  supportOffText,
  supportOnText,
  tapMessage,
  TAP_CODES,
} from "./messages";

// The words for support and participate taps (#102).
describe("tap messages (#102)", () => {
  it("keeps today's confirmations", () => {
    expect(supportOnText(131)).toBe("You support #131.");
    expect(SUPPORT_HINT).toBe("Support helps SGA decide!");
    expect(supportOffText(131)).toBe("You no longer support #131.");
    expect(participateOnText(131)).toBe("You offered to help with #131.");
    expect(PARTICIPATE_HINT).toBe("SGA may email you if it moves forward.");
    expect(participateOffText(131)).toBe("You withdrew your offer to help with #131.");
  });

  it("names the reason for the codes a student can act on", () => {
    expect(tapMessage("closed")).toBe("This idea is not taking support or offers to help right now.");
    expect(tapMessage("not_found")).toBe("We could not find this idea. It may have been taken down.");
    expect(tapMessage("rate_limited")).toBe("That was a lot of taps. Wait a minute, then try again.");
    expect(tapMessage("signed_out")).toBe("You're signed out. Sign in again to change this.");
    expect(tapMessage("unexpected")).toBe("That didn't go through. Try again.");
  });

  it("describes a saved tap that is kept and one that is dropped", () => {
    expect(savedTapKeptText(131)).toBe(
      "Your tap on #131 is not saved yet. We will try again next time you open a page.",
    );
    expect(savedTapDroppedText(131, "closed")).toBe(
      "#131 is not taking support or offers to help right now, so your tap was not saved.",
    );
    expect(savedTapDroppedText(131, "not_found")).toBe("We could not find #131, so your tap was not saved.");
    expect(savedTapDroppedText(131, "invalid")).toBe("Your tap on #131 was not saved.");
  });

  it("has copy for every code, with no em dash and no promise words", () => {
    const all = [
      ...TAP_CODES.map(tapMessage),
      supportOnText(1),
      supportOffText(1),
      participateOnText(1),
      participateOffText(1),
      SUPPORT_HINT,
      PARTICIPATE_HINT,
      savedTapKeptText(1),
      savedTapDroppedText(1, "closed"),
      savedTapDroppedText(1, "not_found"),
      savedTapDroppedText(1, "invalid"),
    ];
    expect(TAP_CODES).toHaveLength(8);
    for (const text of all) {
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toMatch(/—|petition|vote|will be/i);
    }
  });
});
