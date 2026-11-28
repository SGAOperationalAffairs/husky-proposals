// Commit subject hook (#171): reject a subject without a leading `#N`, the format in
// CLAUDE.md ("#N <imperative lowercase summary>"). Installed once per clone with
//
//   git config core.hooksPath .githooks
//
// `.githooks/commit-msg` calls this file with the path of the message git is about to use.
import { readFileSync } from "node:fs";

const SUBJECT = /^#\d+ \S/;

export function checkSubject(message) {
  const subject = message.split("\n")[0];
  if (SUBJECT.test(subject) || subject.startsWith("Merge ")) return null;
  return `Commit subject must start with the issue number, like "#N add the thing". Got: "${subject}"`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problem = checkSubject(readFileSync(process.argv[2], "utf8"));
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
}
