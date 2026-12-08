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

test("an editor that handles paste receives the text as plain-text clipboard data", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"></div>');
  let pasted = null;
  w.document.getElementById("prompt-textarea").addEventListener("paste", (e) => {
    e.preventDefault();
    pasted = e.clipboardData.getData("text/plain");
  });
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.equal(pasted, TEXT);
});

test("an unsent draft left in the editor is selected so the paste replaces it", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"><p>old draft</p></div>');
  let selected = null;
  w.document.getElementById("prompt-textarea").addEventListener("paste", (e) => {
    e.preventDefault();
    selected = w.getSelection().toString();
  });
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.equal(selected, "old draft");
});

test("an editor that ignores paste gets the text through insertText", async () => {
  const w = load('<div id="prompt-textarea" contenteditable="true"></div>');
  const commands = [];
  w.document.execCommand = (name, ui, value) => {
    commands.push([name, value]);
    return true;
  };
  const r = await w.ACC.fillComposer(w.document, TEXT, FAST);
  assert.equal(r.ok, true);
  assert.deepEqual(commands, [["insertText", TEXT]]);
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
      e.preventDefault();
      pasted = e.clipboardData.getData("text/plain");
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
