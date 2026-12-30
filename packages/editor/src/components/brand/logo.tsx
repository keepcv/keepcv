import { cn } from "../../lib/cn.js";
import drawer from "../art/drawer.svg?raw";
import { svgMarkup } from "../art/markup.js";
import wordmark from "../art/wordmark.svg?raw";

const markMarkup = `<g>${svgMarkup(drawer)}</g>`;
const logoMarkup = svgMarkup(wordmark);

export function Logo({
  mark = false,
  label,
  className,
}: {
  mark?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={mark ? "0 0 64 64" : "0 0 436 96"}
      fill="currentColor"
      focusable="false"
      className={cn("h-7 w-auto shrink-0", mark ? "text-brand-text" : "text-text", className)}
      aria-hidden={label === undefined ? true : undefined}
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      dangerouslySetInnerHTML={{ __html: mark ? markMarkup : logoMarkup }}
    />
  );
}
