import { connection } from "next/server";
import { loadViewerTaps } from "@/app/_taps/loadViewerTaps";
import { listWall } from "./data";
import { IdeaWall } from "./IdeaWall";

// Loads a list's public ideas once and hands them to the wall, which filters
// in the browser (#61, #63). Rendered per request, so the first page arrives
// with the URL's filters already applied, even before JavaScript runs. The ideas
// are cached and the same for everyone; the viewer's own taps are read per
// request beside them, never inside them (#102).
export async function Wall() {
  await connection();
  const [ideas, viewer] = await Promise.all([listWall(), loadViewerTaps()]);
  return <IdeaWall ideas={ideas} viewer={viewer} />;
}
