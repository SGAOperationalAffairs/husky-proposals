import { existsSync, readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GuideLink, LEADER_GUIDE_URL } from "./GuideLink";

afterEach(cleanup);

const GUIDE_PATH = "docs/reviewer-guide.md";

describe("leader guide (#217)", () => {
  it("renders one link to the guide that opens in a new tab safely", () => {
    render(<GuideLink>Read the guide</GuideLink>);
    const link = screen.getByRole("link", { name: "Read the guide" });
    expect(link.getAttribute("href")).toBe(LEADER_GUIDE_URL);
    expect(link.getAttribute("target")).toBe("_blank");
    const rel = link.getAttribute("rel") ?? "";
    expect(rel).toContain("noopener");
    expect(rel).toContain("noreferrer");
  });

  it("points at a guide file that exists", () => {
    expect(LEADER_GUIDE_URL.endsWith(`/blob/dev/${GUIDE_PATH}`)).toBe(true);
    expect(existsSync(GUIDE_PATH)).toBe(true);
  });

  it("keeps the guide's copy plain: no em dash, none of the banned words", () => {
    const text = readFileSync(GUIDE_PATH, "utf8");
    expect(text).not.toContain("—");
    // The guide names a banned word only to say not to use it, on the one line that does.
    const checked = text
      .toLowerCase()
      .split("\n")
      .filter((line) => !line.includes("not a vote") && !line.includes("never"))
      .join("\n");
    for (const banned of ["petition", "vote", "slots", "guarantee", "will be done"]) {
      expect(checked, banned).not.toContain(banned);
    }
  });

  it("has every section, so one cannot be dropped silently", () => {
    const text = readFileSync(GUIDE_PATH, "utf8");
    expect(text).toContain("# Guide for chairs and directors");
    for (const heading of [
      "## Reviewing a post",
      "## Moving an idea along",
      "## Posting an update",
      '## The update flag and "Still working, no news"',
      "## What stays confidential",
      "## How to write for students",
    ]) {
      expect(text, heading).toContain(heading);
    }
  });
});
