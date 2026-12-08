import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const m = JSON.parse(readFileSync(new URL("../../extension/manifest.json", import.meta.url), "utf8"));
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));

test("manifest pins identity, version and Firefox floor", () => {
  assert.equal(m.manifest_version, 3);
  assert.equal(m.name, "TLDR Me");
  assert.equal(m.version, pkg.version);
  assert.equal(m.browser_specific_settings.gecko.id, "tldr-me@ismailcelik-tr");
  assert.equal(m.browser_specific_settings.gecko.strict_min_version, "140.0");
});

test("manifest declares data collection", () => {
  assert.deepEqual(m.browser_specific_settings.gecko.data_collection_permissions, {
    required: ["websiteContent", "browsingActivity"],
  });
});

test("manifest requests only the agreed permissions", () => {
  assert.deepEqual([...m.permissions].sort(), ["activeTab", "clipboardWrite", "menus", "notifications", "scripting"]);
  assert.deepEqual(m.host_permissions, ["*://www.youtube.com/*", "https://chatgpt.com/*"]);
});

test("manifest runs nothing before a user action", () => {
  assert.equal(m.content_scripts, undefined);
  assert.equal(m.action.default_popup, undefined);
  assert.deepEqual(m.background, { scripts: ["background/background.js"], type: "module" });
});

test("manifest text comes from the locales, English by default", () => {
  assert.equal(m.default_locale, "en");
  assert.equal(m.description, "__MSG_extensionDescription__");
  assert.equal(m.action.default_title, "__MSG_tldrMe__");
});

test("the toolbar title and the context menu item read TLDR Me in every locale", () => {
  for (const lang of ["en", "tr"]) {
    const messages = JSON.parse(readFileSync(new URL(`../../extension/_locales/${lang}/messages.json`, import.meta.url), "utf8"));
    assert.equal(messages.tldrMe.message, "TLDR Me", lang);
  }
});
