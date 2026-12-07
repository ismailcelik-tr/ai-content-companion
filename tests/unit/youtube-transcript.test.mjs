import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, loadContentWindow } from "../helpers/content-window.mjs";

const FILES = ["extension/content/youtube-transcript.js"];
const URL_V = "https://www.youtube.com/watch?v=abcDEF12345&t=42s";
const FAST = { timeoutMs: 50, buttonWaitMs: 50, settleMs: 10 };

const EXPANDED = 'visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"';

function expandedPanel(text, visibility = EXPANDED) {
  return `<ytd-engagement-panel-section-list-renderer target-id="engagement-panel-searchable-transcript" ${visibility}>` +
    '<ytd-transcript-segment-renderer><div class="segment-timestamp">0:01</div>' +
    `<yt-formatted-string class="segment-text">${text}</yt-formatted-string></ytd-transcript-segment-renderer>` +
    "</ytd-engagement-panel-section-list-renderer>";
}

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
    w.document.getElementById("panels").innerHTML = expandedPanel("opened");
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

test("segments in a hidden panel from an earlier video are ignored", async () => {
  const w = load("youtube-no-transcript.html");
  w.document.body.insertAdjacentHTML("beforeend", expandedPanel("stale", 'visibility="ENGAGEMENT_PANEL_VISIBILITY_HIDDEN"'));
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, false);
  assert.equal(r.code, "NO_TRANSCRIPT");
});

test("a transcript that keeps growing past the timeout is reported, not awaited forever", { timeout: 2000 }, async () => {
  const w = load("youtube-panel-open.html");
  const panel = w.document.querySelector("ytd-engagement-panel-section-list-renderer");
  const timer = w.setInterval(() => {
    panel.insertAdjacentHTML("beforeend", '<ytd-transcript-segment-renderer><yt-formatted-string class="segment-text">more</yt-formatted-string></ytd-transcript-segment-renderer>');
  }, 2);
  const r = await w.ACC.extractTranscript(w.document, FAST);
  w.clearInterval(timer);
  assert.equal(r.ok, false);
  assert.equal(r.code, "TRANSCRIPT_TIMEOUT");
});

test("a watch page that renders late is waited for before giving up", async () => {
  const w = loadContentWindow("<!DOCTYPE html><html><body></body></html>", URL_V, FILES);
  w.setTimeout(() => {
    w.document.body.innerHTML =
      '<ytd-watch-metadata><h1><yt-formatted-string>Late</yt-formatted-string></h1>' +
      '<div id="description-inline-expander"><tp-yt-paper-button id="expand">more</tp-yt-paper-button></div></ytd-watch-metadata>';
    w.document.getElementById("expand").addEventListener("click", () => {
      w.document.getElementById("description-inline-expander").insertAdjacentHTML("beforeend",
        "<ytd-video-description-transcript-section-renderer><button>Show transcript</button></ytd-video-description-transcript-section-renderer>");
      w.document.querySelector("ytd-video-description-transcript-section-renderer button").addEventListener("click", () => {
        w.document.body.insertAdjacentHTML("beforeend", expandedPanel("late line"));
      });
    });
  }, 80);
  const r = await w.ACC.extractTranscript(w.document, { timeoutMs: 500, buttonWaitMs: 50, settleMs: 10 });
  assert.equal(r.ok, true);
  assert.equal(r.video.title, "Late");
  assert.equal(r.video.segments[0].text, "late line");
});

test("the modern transcript view yields segment text without the spoken timestamp", async () => {
  const w = load("youtube-panel-modern.html");
  const r = await w.ACC.extractTranscript(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(r.video.segments.length, 2);
  assert.deepEqual({ ...r.video.segments[0] }, { time: "0:00", text: "first line" });
  assert.deepEqual({ ...r.video.segments[1] }, { time: "0:07", text: "second line" });
  assert.equal(r.video.language, undefined);
});
