import type { SavedTap, TapKind } from "./savedTaps";

// Applies the taps a student made while signed out, each at most once (#102). The actions
// set a state and never toggle, so a repeat would be harmless on the server; what makes
// "at most once" true is taking the tap out of storage before its call. A tap is put back
// only when the failure is temporary.
export type TapStore = {
  load(now: Date): SavedTap[];
  take(kind: TapKind, number: number): void;
  put(tap: SavedTap): void;
};

export type RunResult = { ok: true } | { ok: false; error: { code: string } };

export type TapOutcome =
  | { status: "applied"; tap: SavedTap }
  | { status: "dropped"; tap: SavedTap; code: string }
  // Put back for the next page load; the run stops at the first one.
  | { status: "kept"; tap: SavedTap };

// A tap that can never succeed on a retry: the idea is closed or gone, or the input was
// refused. Anything else (a limit, the network, a signed-out session) may pass later.
const PERMANENT = new Set(["closed", "not_found", "invalid", "not_allowed"]);

// One run at a time: a second call while one is running (a Strict Mode double effect, or
// two mounts) gets the same promise, so each tap runs once and both see the same outcomes.
let inFlight: Promise<TapOutcome[]> | null = null;

export function applySavedTaps(
  store: TapStore,
  run: (tap: SavedTap) => Promise<RunResult>,
  now: Date,
): Promise<TapOutcome[]> {
  inFlight ??= apply(store, run, now).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function apply(
  store: TapStore,
  run: (tap: SavedTap) => Promise<RunResult>,
  now: Date,
): Promise<TapOutcome[]> {
  const outcomes: TapOutcome[] = [];
  for (const tap of store.load(now)) {
    store.take(tap.kind, tap.number);
    let result: RunResult;
    try {
      result = await run(tap);
    } catch {
      store.put(tap);
      outcomes.push({ status: "kept", tap });
      break;
    }
    if (result.ok) {
      outcomes.push({ status: "applied", tap });
    } else if (PERMANENT.has(result.error.code)) {
      outcomes.push({ status: "dropped", tap, code: result.error.code });
    } else {
      store.put(tap);
      outcomes.push({ status: "kept", tap });
      break;
    }
  }
  return outcomes;
}
