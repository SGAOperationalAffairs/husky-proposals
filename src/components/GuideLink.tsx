import type { ReactNode } from "react";

// Points at `dev`, the default branch, so the link works on the dev site before the
// v0.9.0 release puts the guide on `main` (#217).
export const LEADER_GUIDE_URL =
  "https://github.com/SGAOperationalAffairs/husky-proposals/blob/dev/docs/reviewer-guide.md";

// The one link to the guide for chairs and directors (#217). A plain anchor, not
// `next/link`, since it leaves the site. It opens a new tab so a half-written decline or
// update in the app is not lost.
export function GuideLink({ children }: { children: ReactNode }) {
  return (
    <a
      href={LEADER_GUIDE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent-text underline underline-offset-4"
    >
      {children}
    </a>
  );
}
