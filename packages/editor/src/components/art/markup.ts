import drawer from "./drawer.svg?raw";

export function svgMarkup(source: string): string {
  return source
    .slice(source.indexOf(">") + 1, source.lastIndexOf("</svg>"))
    .replace("<!-- drawer -->", () => svgMarkup(drawer))
    .replace(/>\s+</g, "><")
    .trim();
}
