// Render script (#170): save one screenshot per named screen, per width, per theme,
// so a person can look at a UI change at phone and desktop sizes in light and dark.
//
//   RENDER_BASE_URL=http://localhost:3000 node scripts/render-screens.mjs [screen...]
//
// Screens come from scripts/render-screens.json. Each has a `name`, a `path`, and an
// optional `interaction` ({ "click": "<button name>" }) to capture a transitional state,
// such as an open dialog. Files land in .temp/renders/. Renders are for human review,
// not a merge gate, so this is not part of `verify`.
import { mkdirSync, readFileSync } from "node:fs";

export const WIDTHS = [390, 1280];
export const THEMES = ["light", "dark"];
export const OUT_DIR = ".temp/renders";

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateScreens(screens) {
  const seen = new Set();
  for (const screen of screens) {
    if (typeof screen.name !== "string" || !NAME.test(screen.name)) {
      throw new Error(`Screen name must be lowercase words joined by dashes: ${screen.name}`);
    }
    if (seen.has(screen.name)) throw new Error(`Duplicate screen name: ${screen.name}`);
    seen.add(screen.name);
    if (typeof screen.path !== "string" || !screen.path.startsWith("/") || screen.path.startsWith("//")) {
      throw new Error(`Screen ${screen.name}: path must start with a single slash`);
    }
    if (screen.interaction !== undefined && typeof screen.interaction.click !== "string") {
      throw new Error(`Screen ${screen.name}: interaction needs a click, the button's name`);
    }
  }
  return screens;
}

// Pure, so the file list can be tested without a browser.
export function planCaptures(screens) {
  return screens.flatMap((screen) =>
    WIDTHS.flatMap((width) =>
      THEMES.map((theme) => ({
        screen: screen.name,
        path: screen.path,
        interaction: screen.interaction,
        width,
        theme,
        file: `${OUT_DIR}/${screen.name}-${width}-${theme}.png`,
      })),
    ),
  );
}

async function capture(captures, baseURL) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  try {
    mkdirSync(OUT_DIR, { recursive: true });
    for (const c of captures) {
      // The theme follows prefers-color-scheme, so emulate it (design/tokens.css).
      const context = await browser.newContext({
        baseURL,
        colorScheme: c.theme,
        viewport: { width: c.width, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await page.goto(c.path);
      if (c.interaction) {
        await page.getByRole("button", { name: c.interaction.click }).first().click();
      }
      await page.screenshot({ path: c.file, fullPage: !c.interaction });
      await context.close();
      console.log(`saved  ${c.file}`);
    }
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { screens } = JSON.parse(readFileSync(new URL("./render-screens.json", import.meta.url), "utf8"));
  validateScreens(screens);
  const wanted = process.argv.slice(2);
  const unknown = wanted.filter((name) => !screens.some((s) => s.name === name));
  if (unknown.length > 0) {
    console.error(`Unknown screen: ${unknown.join(", ")}`);
    process.exit(2);
  }
  const chosen = wanted.length === 0 ? screens : screens.filter((s) => wanted.includes(s.name));
  await capture(planCaptures(chosen), process.env.RENDER_BASE_URL ?? "http://localhost:3000");
}
