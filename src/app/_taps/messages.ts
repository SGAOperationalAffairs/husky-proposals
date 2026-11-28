// The words for support and participate taps (#102): the confirmations, the reason a tap
// did not go through, and what happens to a tap saved while signed out. Plain copy, and
// nothing that promises action (CLAUDE.md, "Support informs, it does not bind").
export type TapCode =
  | "cross_origin"
  | "signed_out"
  | "invalid"
  | "not_allowed"
  | "not_found"
  | "closed"
  | "rate_limited"
  | "unexpected";

export const TRY_AGAIN_TEXT = "That didn't go through. Try again.";

// A Record, so a new code fails to compile until it has copy.
const TEXT: Record<TapCode, string> = {
  cross_origin: TRY_AGAIN_TEXT,
  invalid: TRY_AGAIN_TEXT,
  not_allowed: TRY_AGAIN_TEXT,
  // A throw on dev or preview (#191); the floater shows the detail.
  unexpected: TRY_AGAIN_TEXT,
  signed_out: "You're signed out. Sign in again to change this.",
  closed: "This idea is not taking support or offers to help right now.",
  not_found: "We could not find this idea. It may have been taken down.",
  rate_limited: "That was a lot of taps. Wait a minute, then try again.",
};

export const TAP_CODES = Object.keys(TEXT) as TapCode[];

export const tapMessage = (code: TapCode): string => TEXT[code];

export const supportOnText = (n: number) => `You support #${n}.`;
export const supportOffText = (n: number) => `You no longer support #${n}.`;
export const SUPPORT_HINT = "Support helps SGA decide!";

export const participateOnText = (n: number) => `You offered to help with #${n}.`;
export const participateOffText = (n: number) => `You withdrew your offer to help with #${n}.`;
export const PARTICIPATE_HINT = "SGA may email you if it moves forward.";

export const savedTapKeptText = (n: number) =>
  `Your tap on #${n} is not saved yet. We will try again next time you open a page.`;

export function savedTapDroppedText(n: number, code: string): string {
  if (code === "closed")
    return `#${n} is not taking support or offers to help right now, so your tap was not saved.`;
  if (code === "not_found") return `We could not find #${n}, so your tap was not saved.`;
  return `Your tap on #${n} was not saved.`;
}
