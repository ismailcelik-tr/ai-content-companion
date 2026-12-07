import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyUrl } from "../../extension/background/page-kind.js";

test("YouTube watch pages carry the video id", () => {
  assert.deepEqual(classifyUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10"), { kind: "youtube-watch", videoId: "dQw4w9WgXcQ" });
  assert.deepEqual(classifyUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ"), { kind: "youtube-watch", videoId: "dQw4w9WgXcQ" });
});

test("YouTube Shorts carry the video id", () => {
  assert.deepEqual(classifyUrl("https://youtube.com/shorts/abcDEF12345"), { kind: "youtube-shorts", videoId: "abcDEF12345" });
});

test("YouTube pages without a video are unsupported", () => {
  assert.equal(classifyUrl("https://www.youtube.com/").kind, "unsupported");
});

test("PDF URLs are recognized regardless of case and query", () => {
  assert.equal(classifyUrl("https://example.com/a.pdf").kind, "pdf");
  assert.equal(classifyUrl("https://example.com/doc.PDF?x=1").kind, "pdf");
});

test("internal and restricted pages are unsupported", () => {
  const urls = [
    "about:addons",
    "about:reader?url=https://x.com",
    "moz-extension://id/p.html",
    "view-source:https://x.com",
    "file:///tmp/a.html",
    "https://addons.mozilla.org/tr/firefox/",
  ];
  for (const u of urls) {
    assert.equal(classifyUrl(u).kind, "unsupported", u);
  }
});

test("ordinary web pages are articles", () => {
  assert.equal(classifyUrl("https://example.com/news/1").kind, "article");
});
