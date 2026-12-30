import type { ReactNode } from "react";
import { cn } from "../../lib/cn.js";
import compose from "../art/compose.svg?raw";
import emptyStore from "../art/emptyStore.svg?raw";
import { svgMarkup } from "../art/markup.js";
import noResults from "../art/noResults.svg?raw";
import snapshot from "../art/snapshot.svg?raw";
import versions from "../art/versions.svg?raw";

const store = { viewBox: "0 0 240 160", markup: svgMarkup(emptyStore) };

export const SPOTS = {
  emptyStore: store,
  permanent: store,
  noResults: { viewBox: "0 0 160 120", markup: svgMarkup(noResults) },
  compose: { viewBox: "0 0 240 160", markup: svgMarkup(compose) },
  versions: { viewBox: "0 0 160 120", markup: svgMarkup(versions) },
  snapshot: { viewBox: "0 0 240 160", markup: svgMarkup(snapshot) },
} as const;

export type SpotName = keyof typeof SPOTS;

export function Spot({ name, className }: { name: SpotName; className?: string }): ReactNode {
  const spot = SPOTS[name];
  return (
    <svg
      viewBox={spot.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn("h-auto w-40 text-text-subtle", className)}
      dangerouslySetInnerHTML={{ __html: spot.markup }}
    />
  );
}
