// Classic content script, injected again on every run: no top-level const/let/class.
// Fills ChatGPT's composer only; sending stays with the user.
(function () {
  const COMPOSER_TIMEOUT_MS = 15000;

  const Code = Object.freeze({
    COMPOSER_NOT_FOUND: "COMPOSER_NOT_FOUND",
    FILL_FAILED: "FILL_FAILED",
  });

  // ChatGPT markup changes without notice: tried in order.
  const COMPOSER = ["#prompt-textarea", 'form [contenteditable="true"]', "form textarea"];

  function findComposer(doc) {
    for (const selector of COMPOSER) {
      const el = doc.querySelector(selector);
      if (el) {
        return el;
      }
    }

    return null;
  }

  function waitForComposer(doc, timeoutMs) {
    const found = findComposer(doc);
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
        const el = findComposer(doc);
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
    const el = await waitForComposer(doc, opts.timeoutMs ?? COMPOSER_TIMEOUT_MS);
    if (!el) {
      return { ok: false, code: Code.COMPOSER_NOT_FOUND };
    }

    const filled = el.tagName === "TEXTAREA" ? fillTextarea(doc, el, text) : fillEditor(doc, el, text);
    return filled ? { ok: true } : { ok: false, code: Code.FILL_FAILED };
  }

  globalThis.ACC = globalThis.ACC || {};
  globalThis.ACC.fillComposer = fillComposer;
})();
