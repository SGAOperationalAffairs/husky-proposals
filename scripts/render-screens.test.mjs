import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OUT_DIR, THEMES, WIDTHS, planCaptures, validateScreens } from "./render-screens.mjs";

const screens = [
  { name: "ideas", path: "/" },
  { name: "share-dialog", path: "/ideas/1", interaction: { click: "Share" } },
];

describe("render script file list (#170)", () => {
  it("plans one capture per screen, per width, per theme", () => {
    const captures = planCaptures(screens);
    expect(captures).toHaveLength(screens.length * WIDTHS.length * THEMES.length);
    expect(WIDTHS).toEqual([390, 1280]);
    expect(THEMES).toEqual(["light", "dark"]);
  });

  it("names each file after its screen, width, and theme, inside .temp/renders", () => {
    const files = planCaptures([screens[0]]).map((c) => c.file);
    expect(OUT_DIR).toBe(".temp/renders");
    expect(files).toEqual([
      ".temp/renders/ideas-390-light.png",
      ".temp/renders/ideas-390-dark.png",
      ".temp/renders/ideas-1280-light.png",
      ".temp/renders/ideas-1280-dark.png",
    ]);
  });

  it("carries the path and the interaction onto each capture", () => {
    const capture = planCaptures([screens[1]])[0];
    expect(capture).toMatchObject({
      screen: "share-dialog",
      path: "/ideas/1",
      interaction: { click: "Share" },
      width: 390,
      theme: "light",
    });
  });

  it("never plans two captures into the same file", () => {
    const files = planCaptures(screens).map((c) => c.file);
    expect(new Set(files).size).toBe(files.length);
  });

  it("rejects a duplicate name, a bad name, and a path that is not site-relative", () => {
    expect(() => validateScreens([screens[0], screens[0]])).toThrow(/duplicate/i);
    expect(() => validateScreens([{ name: "Has Spaces", path: "/" }])).toThrow(/name/i);
    expect(() => validateScreens([{ name: "ok", path: "https://example.com" }])).toThrow(/path/i);
    expect(() => validateScreens([{ name: "ok", path: "/", interaction: {} }])).toThrow(/interaction/i);
  });

  it("accepts the committed screen list", () => {
    const { screens: committed } = JSON.parse(
      readFileSync(new URL("./render-screens.json", import.meta.url), "utf8"),
    );
    expect(() => validateScreens(committed)).not.toThrow();
  });
});
