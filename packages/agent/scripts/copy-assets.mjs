import { copyFileSync } from "node:fs";

copyFileSync(
  new URL("../src/system-prompt.txt", import.meta.url),
  new URL("../dist/system-prompt.txt", import.meta.url),
);
