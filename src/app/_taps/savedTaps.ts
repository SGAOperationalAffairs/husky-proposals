import { z } from "zod";
import { DAY_MS } from "@/core/days";

// A support or participate tap made while signed out is kept for after sign-in (#102).
// It lives in sessionStorage, like the post draft (#181): per tab, so on a shared lab
// computer a tap left behind can never be applied to the next student who signs in.
// It holds only a kind and a public idea number, no account data.
const KEY = "husky-proposals:saved-taps";

export const SAVED_TAP_TTL_MS = DAY_MS;
export const SAVED_TAP_CAP = 20;

const savedTapSchema = z.object({
  kind: z.enum(["support", "participate"]),
  number: z.number().int().positive(),
  savedAt: z.iso.datetime(),
});

export type SavedTap = z.infer<typeof savedTapSchema>;
export type TapKind = SavedTap["kind"];

// Storage is outside our code, so what comes back is checked, not trusted: anything that
// fails the shape is treated as empty. Expiry is applied in loadTaps.
function read(): SavedTap[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw === null) return [];
    const parsed = z.array(savedTapSchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

// Every call is wrapped: private mode or a full quota must never break a tap.
function write(taps: SavedTap[]): void {
  try {
    if (taps.length === 0) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(taps));
  } catch {
    // Nothing to do: a saved tap is a convenience.
  }
}

const same = (a: Pick<SavedTap, "kind" | "number">, b: Pick<SavedTap, "kind" | "number">) =>
  a.kind === b.kind && a.number === b.number;

export function loadTaps(now: Date): SavedTap[] {
  return read().filter((tap) => now.getTime() - new Date(tap.savedAt).getTime() < SAVED_TAP_TTL_MS);
}

// A newer tap on the same kind and idea replaces the old one.
export function saveTap(kind: TapKind, number: number, now: Date): void {
  restoreTap({ kind, number, savedAt: now.toISOString() });
}

// Puts a tap back as it was, with its first save time, so a tap that keeps failing still
// expires a day after it was made.
export function restoreTap(tap: SavedTap): void {
  const rest = read().filter((t) => !same(t, tap));
  write([...rest, tap].slice(-SAVED_TAP_CAP));
}

// Two names for two reasons: taking a tap to apply it, or a newer explicit tap replacing it.
export function takeTap(kind: TapKind, number: number): void {
  write(read().filter((t) => !same(t, { kind, number })));
}

export const forgetTap = takeTap;

// `/sign-in` runs safeNextPath on `next`. The hash is left out.
export const signInHref = (pathname: string, search: string): string =>
  `/sign-in?next=${encodeURIComponent(pathname + search)}`;
