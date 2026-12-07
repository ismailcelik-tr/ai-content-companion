// Classic content script, injected again on every run: no top-level const/let/class.
// Fills ChatGPT's composer and turns thinking on; sending stays with the user.
(function () {
  const COMPOSER_TIMEOUT_MS = 15000;
  const THINKING_TIMEOUT_MS = 5000;

  const Code = Object.freeze({
    COMPOSER_NOT_FOUND: "COMPOSER_NOT_FOUND",
    FILL_FAILED: "FILL_FAILED",
    THINKING_NOT_FOUND: "THINKING_NOT_FOUND",
    THINKING_UNAVAILABLE: "THINKING_UNAVAILABLE",
  });

  // ChatGPT markup changes without notice: tried in order.
  const COMPOSER = ["#prompt-textarea", 'form [contenteditable="true"]', "form textarea"];

  // The toggle's label is localized ("Düşünme"); its icon is not.
  const THINKING_ICON = 'use[href*="icon-brain"]';

  function findComposer(doc) {
    for (const selector of COMPOSER) {
      const el = doc.querySelector(selector);
      if (el) {
        return el;
      }
    }

    return null;
  }

  function findThinking(doc) {
    return doc.querySelector(THINKING_ICON)?.closest("button") ?? null;
  }

  function waitFor(doc, find, timeoutMs) {
    const found = find(doc);
    if (found) {
      return Promise.resolve(found);
    }

    return new Promise((resolve) => {
      const done = (value) => {
        observer.disconnect();
        clearTimeout(timer);
        resolve(value);
      };

      const observer = new MutationObserver(() => {
        const el = find(doc);
        if (el) {
          done(el);
        }
      });

      const timer = setTimeout(() => done(null), timeoutMs);
      observer.observe(doc.documentElement, { childList: true, subtree: true });
    });
  }

  // React tracks textarea values; the prototype setter bypasses its cache.
  function fillTextarea(doc, el, text) {
    const setter = Object.getOwnPropertyDescriptor(doc.defaultView.HTMLTextAreaElement.prototype, "value").set;
    setter.call(el, text);
    el.dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
    return true;
  }

  // A paste event lets the editor treat the text as a user paste (long text
  // may become an attachment). insertText covers editors that ignore it.
  // ChatGPT restores an unsent draft; selecting it first makes both replace it.
  function fillEditor(doc, el, text) {
    el.focus();
    doc.getSelection().selectAllChildren(el);

    const data = new DataTransfer();
    data.setData("text/plain", text);
    const paste = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    if (!el.dispatchEvent(paste)) {
      return true;
    }

    return doc.execCommand("insertText", false, text);
  }

  async function fillComposer(doc, text, opts = {}) {
    const el = await waitFor(doc, findComposer, opts.timeoutMs ?? COMPOSER_TIMEOUT_MS);
    if (!el) {
      return { ok: false, code: Code.COMPOSER_NOT_FOUND };
    }

    const filled = el.tagName === "TEXTAREA" ? fillTextarea(doc, el, text) : fillEditor(doc, el, text);
    return filled ? { ok: true } : { ok: false, code: Code.FILL_FAILED };
  }

  async function enableThinking(doc, opts = {}) {
    const button = await waitFor(doc, findThinking, opts.timeoutMs ?? THINKING_TIMEOUT_MS);
    if (!button) {
      return { ok: false, code: Code.THINKING_NOT_FOUND };
    }

    if (button.getAttribute("aria-pressed") === "true") {
      return { ok: true };
    }

    if (button.disabled || button.getAttribute("aria-disabled") === "true") {
      return { ok: false, code: Code.THINKING_UNAVAILABLE };
    }

    button.click();
    return { ok: true };
  }

  globalThis.ACC = globalThis.ACC || {};
  globalThis.ACC.fillComposer = fillComposer;
  globalThis.ACC.enableThinking = enableThinking;
})();
