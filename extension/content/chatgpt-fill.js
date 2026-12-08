// Classic content script, injected again on every run: no top-level const/let/class.
// Fills ChatGPT's composer, turns thinking on and sends a prefilled prompt.
(function () {
  const COMPOSER_TIMEOUT_MS = 15000;
  const THINKING_TIMEOUT_MS = 5000;
  const THINKING_CONFIRM_MS = 2000;
  const SUBMIT_TIMEOUT_MS = 10000;

  const Code = Object.freeze({
    COMPOSER_NOT_FOUND: "COMPOSER_NOT_FOUND",
    FILL_FAILED: "FILL_FAILED",
    THINKING_NOT_FOUND: "THINKING_NOT_FOUND",
    THINKING_UNAVAILABLE: "THINKING_UNAVAILABLE",
    THINKING_NOT_CONFIRMED: "THINKING_NOT_CONFIRMED",
    SUBMIT_NOT_READY: "SUBMIT_NOT_READY",
  });

  // ChatGPT markup changes without notice: tried in order.
  const COMPOSER = ["#prompt-textarea", 'form [contenteditable="true"]', "form textarea"];

  // The toggle's label is localized ("Düşünme"); its icon is not.
  const THINKING_ICON = 'use[href*="icon-brain"]';

  // The send button's label is localized ("Gönder"); tried in order.
  const SUBMIT = ['button[type="submit"]:has(.icon-primary-action)', 'form button[type="submit"]'];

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

  function isEnabled(button) {
    return !button.disabled && button.getAttribute("aria-disabled") !== "true";
  }

  function hasText(el) {
    const text = el.tagName === "TEXTAREA" ? el.value : el.textContent;
    return text.trim() !== "";
  }

  // Ready only with text in the composer and an enabled send button.
  function findReadySubmit(doc) {
    const el = findComposer(doc);
    if (!el || !hasText(el)) {
      return null;
    }

    for (const selector of SUBMIT) {
      const button = doc.querySelector(selector);
      if (button) {
        return isEnabled(button) ? button : null;
      }
    }

    return null;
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
      // Attributes too: the send button turns enabled and the toggle pressed in place.
      observer.observe(doc.documentElement, { childList: true, subtree: true, characterData: true, attributes: true });
    });
  }

  // React tracks textarea values; the prototype setter bypasses its cache.
  function fillTextarea(doc, el, text) {
    const setter = Object.getOwnPropertyDescriptor(doc.defaultView.HTMLTextAreaElement.prototype, "value").set;
    setter.call(el, text);
    el.dispatchEvent(new doc.defaultView.Event("input", { bubbles: true }));
    return true;
  }

  // Whitespace differs once the editor splits lines into paragraphs.
  const CHECKED_PREFIX = 200;

  function holds(el, text) {
    const squash = (value) => value.replace(/\s+/g, "");
    return squash(el.textContent).includes(squash(text).slice(0, CHECKED_PREFIX));
  }

  // A paste event lets the editor treat the text as a user paste (long text
  // may become an attachment). insertText covers editors that ignore it.
  // ChatGPT restores an unsent draft; selecting it first makes both replace it.
  // ChatGPT cancels a synthetic paste and inserts nothing (#23): a fill counts
  // only once the editor holds the text.
  function fillEditor(doc, el, text) {
    el.focus();
    doc.getSelection().selectAllChildren(el);

    const data = new DataTransfer();
    data.setData("text/plain", text);
    const paste = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    if (!el.dispatchEvent(paste) && holds(el, text)) {
      return true;
    }

    return doc.execCommand("insertText", false, text) && holds(el, text);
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

    if (!isEnabled(button)) {
      return { ok: false, code: Code.THINKING_UNAVAILABLE };
    }

    // Sending before the toggle settles would send without thinking.
    button.click();
    const pressed = (d) => (findThinking(d)?.getAttribute("aria-pressed") === "true" ? true : null);
    if (!(await waitFor(doc, pressed, opts.timeoutMs ?? THINKING_CONFIRM_MS))) {
      return { ok: false, code: Code.THINKING_NOT_CONFIRMED };
    }

    return { ok: true };
  }

  async function submitComposer(doc, opts = {}) {
    const button = await waitFor(doc, findReadySubmit, opts.timeoutMs ?? SUBMIT_TIMEOUT_MS);
    if (!button) {
      return { ok: false, code: Code.SUBMIT_NOT_READY };
    }

    button.click();
    return { ok: true };
  }

  globalThis.ACC = globalThis.ACC || {};
  globalThis.ACC.fillComposer = fillComposer;
  globalThis.ACC.enableThinking = enableThinking;
  globalThis.ACC.submitComposer = submitComposer;
})();
