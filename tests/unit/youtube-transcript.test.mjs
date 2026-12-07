import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, loadContentWindow } from "../helpers/content-window.mjs";

const FILES = ["extension/content/youtube-transcript.js"];
const URL_V = "https://www.youtube.com/watch?v=abcDEF12345&t=42s";
const FAST = { timeoutMs: 50, buttonWaitMs: 50, settleMs: 10 };

function load(name) {
  return loadContentWindow(fixture(name), URL_V, FILES);
}

test("an open panel yields segments, language and page metadata", async () => {
  const w = load("youtube-panel-open.html");
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(r.video.videoId, "abcDEF12345");
  assert.equal(r.video.url, "https://www.youtube.com/watch?v=abcDEF12345");
  assert.equal(r.video.title, "How Sourdough Rises");
  assert.equal(r.video.description, "A short look at wild yeast and bacteria.");
  assert.equal(r.video.language, "English (auto-generated)");
  assert.equal(r.video.segments.length, 3);
  assert.deepEqual({ ...r.video.segments[0] }, { time: "0:00", text: "first line" });
  assert.deepEqual({ ...r.video.segments[1] }, { time: "0:04", text: "second line" });
  assert.deepEqual({ ...r.video.segments[2] }, { text: "[Music]" });
});

test("a closed panel is opened through the transcript button", async () => {
  const w = load("youtube-panel-closed.html");
  w.document.querySelector("button").addEventListener("click", () => {
    w.document.getElementById("panels").innerHTML =
      '<ytd-transcript-segment-renderer><div class="segment-timestamp">0:01</div>' +
      '<yt-formatted-string class="segment-text">opened</yt-formatted-string></ytd-transcript-segment-renderer>';
  });
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(r.video.segments[0].text, "opened");
});

test("a panel that never loads times out", async () => {
  const w = load("youtube-panel-closed.html");
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, false);
  assert.equal(r.code, "TRANSCRIPT_TIMEOUT");
});

test("a video without a transcript button has no transcript", async () => {
  const w = load("youtube-no-transcript.html");
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, false);
  assert.equal(r.code, "NO_TRANSCRIPT");
});

test("segments with no text are an empty transcript", async () => {
  const w = load("youtube-panel-open.html");
  w.document.querySelectorAll(".segment-text").forEach((el) => {
    el.textContent = " ";
  });
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, false);
  assert.equal(r.code, "TRANSCRIPT_EMPTY");
});

test("the script can be injected twice", async () => {
  const w = loadContentWindow(fixture("youtube-panel-open.html"), URL_V, [...FILES, ...FILES]);
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, true);
});
