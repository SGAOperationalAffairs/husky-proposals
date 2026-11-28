"use client";

import { SupportPair } from "@/components/SupportPair";
import type { BoardCode } from "@/core/boards";
import { useTaps } from "./useTaps";
import type { ViewerTaps } from "./viewerTaps";

// The labeled pair on an idea's page (#102), on the feature's one hook.
export function TapsSupportPair({
  ideaNumber,
  board,
  viewer,
}: {
  ideaNumber: number;
  board: BoardCode;
  viewer: ViewerTaps;
}) {
  const taps = useTaps(viewer, { boardOf: () => board });
  return <SupportPair look="buttons" ideaNumber={ideaNumber} board={board} {...taps(ideaNumber, board)} />;
}
