// Copies third-party libraries unmodified into the packaged extension.
import { copyFileSync, mkdirSync } from "node:fs";

const SOURCE = new URL("../node_modules/@mozilla/readability/", import.meta.url);
const TARGET = new URL("../extension/vendor/", import.meta.url);
const FILES = ["Readability.js", "LICENSE.md"];

mkdirSync(TARGET, { recursive: true });
for (const file of FILES) {
  copyFileSync(new URL(file, SOURCE), new URL(file, TARGET));
}
