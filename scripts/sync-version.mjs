// Runs from `npm version`: package.json is the single source of the version.
import { readFileSync, writeFileSync } from "node:fs";

const PACKAGE = new URL("../package.json", import.meta.url);
const MANIFEST = new URL("../extension/manifest.json", import.meta.url);

const { version } = JSON.parse(readFileSync(PACKAGE, "utf8"));
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
manifest.version = version;
writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
