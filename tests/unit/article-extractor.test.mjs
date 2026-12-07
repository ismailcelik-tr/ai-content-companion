import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, loadContentWindow } from "../helpers/content-window.mjs";

const FILES = ["extension/vendor/Readability.js", "extension/content/article-extractor.js"];
const URL_A = "https://news.example/a";

function extract(name, prepare = () => {}) {
  const w = loadContentWindow(fixture(name), URL_A, FILES);
  prepare(w);
  return { w, r: w.ACC.extractArticle(w.document) };
}

test("news article yields metadata and paragraph-separated text", () => {
  const { r } = extract("news-article.html");
  assert.equal(r.ok, true);
  assert.equal(r.method, "readability");
  assert.equal(r.article.url, URL_A);
  assert.match(r.article.title, /Şehirde Yeni Bisiklet Yolları Açıldı/);
  assert.equal(r.article.author, "Ayşe Yılmaz");
  assert.equal(r.article.published, "2026-11-30T09:00:00Z");
  assert.equal(r.article.description, "Belediye, şehir merkezinde 12 kilometrelik yeni bisiklet yolu açtı.");
  assert.match(r.article.text, /Belediye, şehir merkezini[^\n]*\n\nYeni hat/);
});

test("long technical article keeps headings and code", () => {
  const { r } = extract("long-technical.html");
  assert.equal(r.ok, true);
  assert.match(r.article.text, /Tasks and microtasks/);
  assert.match(r.article.text, /Promise\.resolve\(\)\.then\(\(\) => console\.log\("microtask"\)\);\n\/\/ prints: microtask, task/);
  assert.ok(r.article.text.length > 1500);
});

test("navigation, ads, sidebar, cookie banner and footer are dropped", () => {
  const { r } = extract("ads-and-nav.html");
  assert.equal(r.ok, true);
  assert.match(r.article.text, /Healthy soil is a mix/);
  assert.doesNotMatch(r.article.text, /NAVJUNK/);
  assert.equal(r.article.description, "What makes soil healthy and how to improve it.");
});

test("when Readability finds nothing, main content is used without navigation", () => {
  const { r } = extract("no-readability.html", (w) => {
    w.Readability.prototype.parse = () => null;
  });
  assert.equal(r.ok, true);
  assert.equal(r.method, "fallback");
  assert.match(r.article.text, /Freeze the main branch/);
  assert.doesNotMatch(r.article.text, /NAVJUNK/);
  assert.equal(r.article.title, "Release Checklist");
});

test("when Readability throws, the fallback still runs", () => {
  const { r } = extract("no-readability.html", (w) => {
    w.Readability.prototype.parse = () => {
      throw new Error("boom");
    };
  });
  assert.equal(r.method, "fallback");
});

test("a cookie wall is reported as insufficient content", () => {
  const { r } = extract("cookie-wall.html");
  assert.equal(r.ok, false);
  assert.equal(r.code, "INSUFFICIENT_CONTENT");
});

test("extraction leaves the page untouched", () => {
  const w = loadContentWindow(fixture("ads-and-nav.html"), URL_A, FILES);
  const before = w.document.body.innerHTML;
  w.ACC.extractArticle(w.document);
  assert.equal(w.document.body.innerHTML, before);
});

test("scripts can be injected twice into the same page", () => {
  const w = loadContentWindow(fixture("news-article.html"), URL_A, [...FILES, ...FILES]);
  assert.equal(w.ACC.extractArticle(w.document).ok, true);
});

test("a long consent wall over an empty app is insufficient content", () => {
  const { r } = extract("cookie-wall-long.html");
  assert.equal(r.ok, false);
  assert.equal(r.code, "INSUFFICIENT_CONTENT");
});
