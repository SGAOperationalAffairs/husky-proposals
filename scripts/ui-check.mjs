// UI checks (#169): the path classifier, the copy lint, and one guard command.
//
//   node scripts/ui-check.mjs classify <files...>   prints `tweak` or `work`
//   node scripts/ui-check.mjs copy [root]           fails on banned copy in src/**/*.tsx
//   node scripts/ui-check.mjs guards [root]         runs the style guard and `copy`
//
// A change is a tweak only when every file is in a UI folder and none is a server
// action, a query, a route, or a schema change. Anything else, or nothing at all, is
// work: the /ui-system skill (#171) uses this to decide how much process a change needs.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { blankComments } from "./check-styles.mjs";

const normalize = (file) => file.replaceAll("\\", "/").replace(/^\.\//, "");

// Files that change behavior even when they sit in a UI folder.
const BEHAVIOR_FILES = /(?:^|\/)(?:actions|route)\.(?:ts|tsx|js|mjs)$/;
const BEHAVIOR_FOLDERS = /^src\/app\/api\//;

const UI_PATTERNS = [
  /^src\/components\/.+\.(?:tsx?|css)$/,
  /^src\/playground\/.+\.(?:tsx?|css)$/,
  /^src\/app\/.*(?:^|\/)(?:page|layout|loading|error|not-found|template)\.tsx$/,
  // Component folders next to the routes, such as src/app/_support/.
  /^src\/app\/(?:[^/]+\/)*_[^/]+\/.+\.(?:tsx|css)$/,
  /^src\/app\/.+\.css$/,
  /^design\/.+/,
];

export function classifyFiles(files) {
  if (files.length === 0) return "work";
  const isUi = (raw) => {
    const file = normalize(raw);
    if (BEHAVIOR_FILES.test(file) || BEHAVIOR_FOLDERS.test(file)) return false;
    return UI_PATTERNS.some((pattern) => pattern.test(file));
  };
  return files.every(isUi) ? "tweak" : "work";
}

// Product rules from CLAUDE.md: no em dashes, never "petition", never a promise of action.
export const copyRules = [
  { name: "em dash", pattern: /—/g },
  { name: "the word petition", pattern: /petition/gi },
  { name: "promise of action", pattern: /will be approved|guaranteed/gi },
];

export function findCopyViolations(sourceWithComments) {
  const source = blankComments(sourceWithComments);
  const found = [];
  for (const rule of copyRules) {
    for (const hit of source.matchAll(rule.pattern)) {
      found.push({
        rule: rule.name,
        text: hit[0],
        line: source.slice(0, hit.index).split("\n").length,
      });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}

// Tests assert on these words on purpose. The playground is local only and never
// compiled into a production build, so its sample tables are not user-facing copy.
export function isCopyFile(raw) {
  const file = normalize(raw);
  return file.endsWith(".tsx") && !file.endsWith(".test.tsx") && !file.startsWith("src/playground/");
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (name === "node_modules" || name === "generated") continue;
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

function runCopy(root) {
  let count = 0;
  for (const path of walk(root)) {
    if (!isCopyFile(relative(".", path))) continue;
    for (const v of findCopyViolations(readFileSync(path, "utf8"))) {
      console.log(`${relative(process.cwd(), path)}:${v.line}  ${v.rule}: ${v.text}`);
      count++;
    }
  }
  console.log(
    count === 0
      ? "copy: ok"
      : `copy: ${count} problem(s). See the product rules in CLAUDE.md (no em dashes, no petitions, no promises).`,
  );
  return count === 0 ? 0 : 1;
}

function runGuards(root) {
  const styles = spawnSync("node", ["scripts/check-styles.mjs", root], { stdio: "inherit" });
  const copy = runCopy(root);
  return styles.status === 0 && copy === 0 ? 0 : 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "classify") {
    console.log(classifyFiles(rest));
  } else if (command === "copy") {
    process.exit(runCopy(rest[0] ?? "src"));
  } else if (command === "guards") {
    process.exit(runGuards(rest[0] ?? "src"));
  } else {
    console.error("Usage: node scripts/ui-check.mjs classify <files...> | copy [root] | guards [root]");
    process.exit(2);
  }
}
