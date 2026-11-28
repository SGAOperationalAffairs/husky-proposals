import { describe, expect, it } from "vitest";
import { classifyFiles, findCopyViolations, isCopyFile } from "./ui-check.mjs";

describe("ui-check classify (#169)", () => {
  it("calls a change a tweak when every file is in a UI folder", () => {
    expect(
      classifyFiles([
        "src/components/IdeaCard.tsx",
        "src/components/IdeaCard.test.tsx",
        "src/app/globals.css",
        "design/tokens.css",
        "src/playground/Playground.tsx",
        "src/app/(tabs)/page.tsx",
        "src/app/ideas/[id]/layout.tsx",
        "src/app/_support/SupportView.tsx",
      ]),
    ).toBe("tweak");
  });

  it.each([
    ["a server action", "src/app/_support/actions.ts"],
    ["a server action in a tsx file", "src/app/_post/actions.tsx"],
    ["a query", "src/db/publicIdeas.ts"],
    ["core logic", "src/core/viewerShapes.ts"],
    ["a route handler", "src/app/api/jobs/route.ts"],
    ["a route under a page folder", "src/app/ideas/[id]/route.ts"],
    ["a schema change", "prisma/schema.prisma"],
    ["a migration", "prisma/migrations/20261101_add_column/migration.sql"],
    ["a script", "scripts/verify.mjs"],
    ["a file outside every UI folder", "package.json"],
  ])("calls a change work when it includes %s", (_label, file) => {
    expect(classifyFiles(["src/components/Button.tsx", file])).toBe("work");
  });

  it("does not treat a lookalike folder as a UI folder", () => {
    expect(classifyFiles(["src/components-old/Thing.ts"])).toBe("work");
  });

  it("normalizes Windows separators and a leading ./", () => {
    expect(classifyFiles([".\\src\\components\\Button.tsx"])).toBe("tweak");
  });

  it("calls an empty change work, since nothing proves it is UI-only", () => {
    expect(classifyFiles([])).toBe("work");
  });
});

describe("ui-check copy lint (#169)", () => {
  const hits = (source) => findCopyViolations(source).map((v) => `${v.rule}: ${v.text}`);

  it("allows plain copy", () => {
    expect(hits(`<p>Support helps SGA decide what to work on.</p>`)).toEqual([]);
  });

  it("rejects an em dash", () => {
    expect(hits(`<p>Pending — under review</p>`)).toEqual(["em dash: —"]);
  });

  it("rejects the word petition in any case", () => {
    expect(hits(`<p>Sign the Petition</p>`)).toEqual(["the word petition: Petition"]);
    expect(hits(`<p>petitions</p>`)).toEqual(["the word petition: petition"]);
  });

  it("rejects promises of action", () => {
    expect(hits(`<p>Your idea will be approved.</p>`)).toEqual(["promise of action: will be approved"]);
    expect(hits(`<p>Action is Guaranteed</p>`)).toEqual(["promise of action: Guaranteed"]);
  });

  it("ignores comments, with the line numbers kept", () => {
    const source = [
      `// Not a petition: support informs (#12). —`,
      `/* guaranteed — */`,
      `{/* will be approved */}`,
      `<p>—</p>`,
    ].join("\n");
    expect(findCopyViolations(source)).toEqual([{ rule: "em dash", text: "—", line: 4 }]);
  });

  it("checks only component sources, not tests or the local playground", () => {
    expect(isCopyFile("src/components/IdeaCard.tsx")).toBe(true);
    expect(isCopyFile("src/app/(tabs)/page.tsx")).toBe(true);
    expect(isCopyFile("src/components/IdeaCard.test.tsx")).toBe(false);
    expect(isCopyFile("src/playground/sections/MyIdeasPageSection.tsx")).toBe(false);
    expect(isCopyFile("src/core/days.ts")).toBe(false);
  });
});
