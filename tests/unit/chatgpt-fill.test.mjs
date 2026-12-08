import { test } from "node:test";
import assert from "node:assert/strict";
import { loadContentWindow } from "../helpers/content-window.mjs";

const FILES = ["extension/content/chatgpt-fill.js"];
const URL_CHATGPT = "https://chatgpt.com/";
const FAST = { timeoutMs: 50 };
const TEXT = "line one\nline two";

// jsdom has neither DataTransfer nor ClipboardEvent; Firefox has both.
function withClipboardEvents(w) {
  w.DataTransfer = class {
    #data = new Map();
    setData(type, value) { this.#data.set(type, value); }
    getData(type) { return this.#data.get(type) ?? ""; }
  };
  w.ClipboardEvent = class extends w.Event {
    constructor(type, init) {
      super(type, init);
      this.clipboardData = init.clipboardData;
    }
  };
  return w;
}

function load(html) {
  return withClipboardEvents(loadContentWindow(`<!DOCTYPE html><body>${html}</body>`, URL_CHATGPT, FILES));
}

// A real editor replaces the selection with the pasted text.
function insertPasted(e) {
  e.preventDefault();
  e.target.textContent = e.clipboardData.getData("text/plain");
}

// Stands in for jsdom's missing insertText; records each command.
function fakeInsertText(w, commands = []) {
  w.document.execCommand = (name, ui, value) => {
    commands.push([name, value]);
    w.document.getElementById("prompt-textarea").textContent = value;
    return true;
  };
  return commands;
}

test("an editor that handles paste receives the text as plain-text clipboard data", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"></div>');
  let pasted = null;
  w.document.getElementById("prompt-textarea").addEventListener("paste", (e) => {
    pasted = e.clipboardData.getData("text/plain");
    insertPasted(e);
  });
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.equal(pasted, TEXT);
});

test("an unsent draft left in the editor is selected so the paste replaces it", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"><p>old draft</p></div>');
  let selected = null;
  w.document.getElementById("prompt-textarea").addEventListener("paste", (e) => {
    selected = w.getSelection().toString();
    insertPasted(e);
  });
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.equal(selected, "old draft");
});

test("an editor that ignores paste gets the text through insertText", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"></div>');
  const commands = fakeInsertText(w);
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.deepEqual(commands, [["insertText", TEXT]]);
});

// Observed in ChatGPT (#23): a synthetic paste is cancelled, nothing inserted.
test("an editor that cancels paste without inserting gets the text through insertText", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"><p>old draft</p></div>');
  const editor = w.document.getElementById("prompt-textarea");
  editor.addEventListener("paste", (e) => e.preventDefault());
  const commands = fakeInsertText(w);
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.deepEqual(commands, [["insertText", TEXT]]);
  assert.equal(editor.textContent, TEXT);
});

test("an insertText that leaves the editor unchanged reports the failure", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"><p>old draft</p></div>');
  w.document.execCommand = () => true;
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "FILL_FAILED" });
});

test("a plain textarea composer gets its value and an input event", async () => {
  const w = load('<form><textarea id="prompt-textarea"></textarea></form>');
  const area = w.document.querySelector("textarea");
  let inputs = 0;
  area.addEventListener("input", () => inputs++);
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.equal(area.value, TEXT);
  assert.equal(inputs, 1);
});

test("a composer rendered after load is still filled", async () => {
  const w = load("");
  let pasted = null;
  w.setTimeout(() => {
    const editor = w.document.createElement("div");
    editor.id = "prompt-textarea";
    editor.contentEditable = "true";
    editor.addEventListener("paste", (e) => {
      pasted = e.clipboardData.getData("text/plain");
      insertPasted(e);
    });
    w.document.body.append(editor);
  }, 10);
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.equal(pasted, TEXT);
});

test("a page without a composer reports it", async () => {
  const w = load("<p>Log in</p>");
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "COMPOSER_NOT_FOUND" });
});

test("an editor that takes neither paste nor insertText reports the failure", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"></div>');
  w.document.execCommand = () => false;
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "FILL_FAILED" });
});

const BRAIN = '<svg><use href="/cdn/assets/icons.svg#codex-icon-brain-regular-20"></use></svg>';

function thinkingButton(pressed, extra = "") {
  return `<button type="button" aria-pressed="${pressed}" ${extra}>${BRAIN}<span>Düşünme</span></button>`;
}

function countClicks(w) {
  let clicks = 0;
  const button = w.document.querySelector("button");
  button.addEventListener("click", () => {
    clicks++;
    button.setAttribute("aria-pressed", "true");
  });
  return () => clicks;
}

test("thinking that is off gets one click", async () => {
  const w = load(thinkingButton(false));
  const clicks = countClicks(w);
  const r = await w.ACC.enableThinking(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(clicks(), 1);
});

test("thinking that is already on is left alone", async () => {
  const w = load(thinkingButton(true));
  const clicks = countClicks(w);
  const r = await w.ACC.enableThinking(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(clicks(), 0);
});

test("a disabled thinking button is not clicked", async () => {
  const w = load(thinkingButton(false, 'aria-disabled="true"'));
  const clicks = countClicks(w);
  const r = await w.ACC.enableThinking(w.document, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "THINKING_UNAVAILABLE" });
  assert.equal(clicks(), 0);
});

test("a thinking button rendered after load is still clicked", async () => {
  const w = load("");
  let clicks = 0;
  w.setTimeout(() => {
    w.document.body.innerHTML = thinkingButton(false);
    const button = w.document.querySelector("button");
    button.addEventListener("click", () => {
      clicks++;
      button.setAttribute("aria-pressed", "true");
    });
  }, 10);
  const r = await w.ACC.enableThinking(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(clicks, 1);
});

test("a page without a thinking button reports it", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"></div>');
  const r = await w.ACC.enableThinking(w.document, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "THINKING_NOT_FOUND" });
});

test("a thinking toggle that does not turn on reports it", async () => {
  const w = load(thinkingButton(false));
  const r = await w.ACC.enableThinking(w.document, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "THINKING_NOT_CONFIRMED" });
});

const SEND = '<button type="submit" aria-label="Gönder"><svg class="icon-primary-action"></svg></button>';

function composer(text, send = SEND) {
  return `<div id="prompt-textarea" contenteditable="true">${text}</div>${send}`;
}

function countSends(w) {
  let sends = 0;
  w.document.addEventListener("click", (e) => {
    if (e.target.closest('button[type="submit"]')) {
      sends++;
    }
  });
  return () => sends;
}

test("a filled composer is sent once", async () => {
  const w = load(composer("<p>summarize this</p>"));
  const sends = countSends(w);
  const r = await w.ACC.submitComposer(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(sends(), 1);
});

test("an empty composer is not sent", async () => {
  const w = load(composer("<p></p>"));
  const sends = countSends(w);
  const r = await w.ACC.submitComposer(w.document, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "SUBMIT_NOT_READY" });
  assert.equal(sends(), 0);
});

test("a send button that stays disabled is not clicked", async () => {
  const w = load(composer("<p>summarize this</p>", SEND.replace("<button", "<button disabled")));
  const sends = countSends(w);
  const r = await w.ACC.submitComposer(w.document, FAST);
  assert.deepEqual({ ...r }, { ok: false, code: "SUBMIT_NOT_READY" });
  assert.equal(sends(), 0);
});

test("a send button enabled after load is clicked", async () => {
  const w = load(composer("<p>summarize this</p>", SEND.replace("<button", "<button disabled")));
  const sends = countSends(w);
  w.setTimeout(() => w.document.querySelector("button").removeAttribute("disabled"), 10);
  const r = await w.ACC.submitComposer(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(sends(), 1);
});

test("text that arrives after load is sent", async () => {
  const w = load(composer(""));
  const sends = countSends(w);
  w.setTimeout(() => {
    w.document.getElementById("prompt-textarea").innerHTML = "<p>summarize this</p>";
  }, 10);
  const r = await w.ACC.submitComposer(w.document, FAST);
  assert.equal(r.ok, true);
  assert.equal(sends(), 1);
});
