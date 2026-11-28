"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { setParticipating } from "@/app/_participate/actions";
import { reportActionOutcome, reportError } from "@/app/_errors/reports";
import { setSupport } from "@/app/_support/actions";
import { useToast } from "@/components/Toast";
import type { BoardCode } from "@/core/boards";
import { applySavedTaps, type RunResult } from "./applySavedTaps";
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
  type TapCode,
} from "./messages";
import { forgetTap, loadTaps, restoreTap, saveTap, signInHref, takeTap, type TapKind } from "./savedTaps";
import type { ViewerTaps } from "./viewerTaps";

// The one hook for Support and I'll participate taps (#102), on the wall and on an idea's
// page. It replaces useLocalTaps and returns the same shape, so IdeaCard and SupportPair
// do not change.
//
// Live (a database): a tap shows at once, calls the action, and is put back with a reason
// if it fails. A tap made while signed out is kept in the tab and applied once after
// sign-in. Sample mode (local and test runs with no database): taps are held in the page
// and toasted, and no action is called, as before.
type Taps = Record<number, boolean>;
// `boardOf` finds an idea's board for a toast whose tap was saved without one (#102).
type Options = {
  navigate?: (href: string) => void;
  now?: () => Date;
  boardOf?: (number: number) => BoardCode | undefined;
};

// A full navigation, because /sign-in redirects off the site (#177).
const goTo = (href: string) => window.location.assign(href);
const clock = () => new Date();

const toTaps = (numbers: number[]): Taps => Object.fromEntries(numbers.map((n) => [n, true]));

export function useTaps(viewer: ViewerTaps, { navigate = goTo, now = clock, boardOf }: Options = {}) {
  const toast = useToast();
  const [supported, setSupported] = useState<Taps>(() => toTaps(viewer.supported));
  const [participating, setParticipating_] = useState<Taps>(() => toTaps(viewer.participating));
  // The newest tap per button. Only its failure puts the button back, since an older
  // tap's failure belongs to a state the student has already moved past.
  const latest = useRef(new Map<string, number>());
  const applied = useRef(false);

  const setPressed = (kind: TapKind, n: number, value: boolean) =>
    (kind === "support" ? setSupported : setParticipating_)((taps) => ({ ...taps, [n]: value }));

  const call = (kind: TapKind, n: number, value: boolean) =>
    kind === "support"
      ? setSupport({ number: n, supported: value })
      : setParticipating({ number: n, participating: value });

  // A call that reports instead of throwing: a throw is reported and counts as `unexpected`.
  async function run(kind: TapKind, n: number, value: boolean): Promise<RunResult> {
    try {
      const result = await call(kind, n, value);
      if (!result.ok) reportActionOutcome(result);
      return result;
    } catch (thrown) {
      // Production rethrows a failed action (#191). Report it, and treat it as temporary.
      reportError("action", thrown);
      return { ok: false, error: { code: "unexpected" } };
    }
  }

  const confirmation = (kind: TapKind, n: number, value: boolean, board?: BoardCode) => {
    const id = `${kind === "support" ? "support" : "participate"}-${n}`;
    if (!value) {
      toast({
        id,
        title: kind === "support" ? supportOffText(n) : participateOffText(n),
        board,
      });
      return;
    }
    toast({
      id,
      title: kind === "support" ? supportOnText(n) : participateOnText(n),
      description: kind === "support" ? SUPPORT_HINT : PARTICIPATE_HINT,
      action: { label: "Undo", onClick: () => void change(kind, n, false, board) },
      board,
    });
  };

  async function change(kind: TapKind, n: number, value: boolean, board?: BoardCode) {
    const key = `${kind}-${n}`;
    const mine = (latest.current.get(key) ?? 0) + 1;
    latest.current.set(key, mine);
    setPressed(kind, n, value);

    if (!viewer.live) {
      confirmation(kind, n, value, board);
      return;
    }
    // A tap made now is newer than one saved earlier for this button.
    forgetTap(kind, n);

    const result = await run(kind, n, value);
    if (result.ok) {
      confirmation(kind, n, value, board);
      return;
    }
    const code = result.error.code as TapCode;
    if (code === "signed_out" && value) {
      // Start sign-in instead of an error. Only the kept tap and the page address leave.
      saveTap(kind, n, now());
      navigate(signInHref(window.location.pathname, window.location.search));
      return;
    }
    if (latest.current.get(key) !== mine) return;
    setPressed(kind, n, !value);
    toast({ title: tapMessage(code), board });
  }

  // Back from sign-in: apply what was saved, once, and say what happened (#102).
  const applySaved = useEffectEvent(() => {
    void applySavedTaps(
      { load: loadTaps, take: takeTap, put: restoreTap },
      (tap) => run(tap.kind, tap.number, true),
      now(),
    ).then((outcomes) => {
      let keptShown = false;
      for (const outcome of outcomes) {
        const { kind, number } = outcome.tap;
        if (outcome.status === "applied") {
          setPressed(kind, number, true);
          confirmation(kind, number, true, boardOf?.(number));
        } else if (outcome.status === "dropped") {
          toast({ id: `saved-${kind}-${number}`, title: savedTapDroppedText(number, outcome.code) });
        } else if (!keptShown) {
          keptShown = true;
          toast({ id: `saved-${kind}-${number}`, title: savedTapKeptText(number) });
        }
      }
    });
  });

  useEffect(() => {
    // Strict Mode runs this twice; the ref keeps it to one pass. Visitors and sample mode
    // apply nothing.
    if (!viewer.live || !viewer.signedIn || applied.current) return;
    applied.current = true;
    applySaved();
  }, [viewer.live, viewer.signedIn]);

  return (n: number, board: BoardCode) => ({
    supported: !!supported[n],
    participating: !!participating[n],
    onSupportChange: (value: boolean) => void change("support", n, value, board),
    onParticipateChange: (value: boolean) => void change("participate", n, value, board),
  });
}
