import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { locale } from "../helpers/i18n.mjs";

const EXTENSION = new URL("../../extension/", import.meta.url);
const LOCALES = ["en", "tr"];

function sources(dir = EXTENSION) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const url = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dir);
    if (entry.isDirectory()) {
      return entry.name === "vendor" || entry.name === "_locales" ? [] : sources(url);
    }

    return /\.(js|html|json)$/.test(entry.name) ? [readFileSync(url, "utf8")] : [];
  });
}

function referencedKeys() {
  const patterns = [/getMessage\(\s*"(\w+)"/g, /data-i18n="(\w+)"/g, /__MSG_(\w+)__/g, /\bt\(\s*"(\w+)"/g];
  const keys = new Set();
  for (const text of sources()) {
    for (const pattern of patterns) {
      for (const [, key] of text.matchAll(pattern)) {
        keys.add(key);
      }
    }
  }

  return keys;
}

test("every locale has the same message keys", () => {
  const [first, ...rest] = LOCALES.map((lang) => Object.keys(locale(lang)).sort());
  for (const keys of rest) {
    assert.deepEqual(keys, first);
  }
});

test("every message key the extension uses exists in every locale", () => {
  const used = referencedKeys();
  assert.ok(used.size > 10, "key patterns matched nothing");
  for (const lang of LOCALES) {
    const messages = locale(lang);
    const missing = [...used].filter((key) => !messages[key]?.message);
    assert.deepEqual(missing, [], `${lang} is missing keys`);
  }
});

test("no user-facing Turkish text remains outside the locales", () => {
  const turkish = /[çğıöşüÇĞİÖŞÜ]/;
  const offending = sources().filter((text) => text.split("\n").some((line) => turkish.test(line) && !line.trim().startsWith("//")));
  assert.equal(offending.length, 0);
});
