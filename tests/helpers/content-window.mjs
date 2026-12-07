import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const ROOT = new URL("../../", import.meta.url);

export function fixture(name) {
  return readFileSync(new URL(`tests/fixtures/${name}`, ROOT), "utf8");
}

// Evaluates classic content scripts in a page window, as scripting.executeScript does.
export function loadContentWindow(html, url, files) {
  const { window } = new JSDOM(html, { url, runScripts: "outside-only" });
  for (const file of files) {
    window.eval(readFileSync(new URL(file, ROOT), "utf8"));
  }

  return window;
}
