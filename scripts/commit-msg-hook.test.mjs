import { describe, expect, it } from "vitest";
import { checkSubject } from "./commit-msg-hook.mjs";

describe("commit subject hook (#171)", () => {
  it("accepts a subject that starts with the issue number", () => {
    expect(checkSubject("#171 add the ui skill\n\nbody")).toBeNull();
  });

  it.each([
    ["no issue number", "add the ui skill"],
    ["a number without the hash", "171 add the ui skill"],
    ["no space after the number", "#171add the ui skill"],
    ["nothing after the number", "#171 "],
    ["a leading blank line", "\n#171 add the ui skill"],
  ])("rejects %s", (_label, message) => {
    expect(checkSubject(message)).toMatch(/#N/);
  });

  it("lets git's own merge subjects through", () => {
    expect(checkSubject("Merge branch 'dev' into 171-ui-skill")).toBeNull();
  });
});
