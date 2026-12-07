// Classic content script, injected again on every run: no top-level const/let/class.
(function () {
  const TRANSCRIPT_TIMEOUT_MS = 8000;
  const BUTTON_WAIT_MS = 3000;
  const SETTLE_MS = 400;
  const WATCH_URL = "https://www.youtube.com/watch?v=";

  const Code = Object.freeze({
    NO_TRANSCRIPT: "NO_TRANSCRIPT",
    TRANSCRIPT_TIMEOUT: "TRANSCRIPT_TIMEOUT",
    TRANSCRIPT_EMPTY: "TRANSCRIPT_EMPTY",
  });

  // YouTube markup changes without notice: each entry lists selectors tried in order.
  const SELECTORS = Object.freeze({
    // Only an open panel: a hidden one can still hold an earlier video's transcript.
    segment: [
      'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"] ytd-transcript-segment-renderer',
      'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"] transcript-segment-view-model',
    ],
    timestamp: [".segment-timestamp", ".ytwTranscriptSegmentViewModelTimestamp"],
    text: [".segment-text", '.ytAttributedStringHost[role="text"]', ".yt-core-attributed-string"],
    metadata: ["ytd-watch-metadata"],
    transcriptButton: ["ytd-video-description-transcript-section-renderer button"],
    expandDescription: ["#description-inline-expander #expand", "tp-yt-paper-button#expand"],
    language: ["ytd-transcript-footer-renderer #label-text", "ytd-transcript-footer-renderer yt-dropdown-menu"],
    title: ["ytd-watch-metadata h1 yt-formatted-string", "ytd-watch-metadata h1"],
    description: ["ytd-watch-metadata #description-inline-expander yt-attributed-string", "#description-inline-expander"],
  });

  const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim();
  const present = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(value));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const fail = (code) => ({ ok: false, code });

  function query(root, selectors) {
    for (const selector of selectors) {
      const el = root.querySelector(selector);
      if (el) {
        return el;
      }
    }

    return null;
  }

  function queryAll(root, selectors) {
    for (const selector of selectors) {
      const els = root.querySelectorAll(selector);
      if (els.length) {
        return [...els];
      }
    }

    return [];
  }

  async function extractTranscript(doc, opts = {}) {
    const timeoutMs = opts.timeoutMs ?? TRANSCRIPT_TIMEOUT_MS;
    const buttonWaitMs = opts.buttonWaitMs ?? BUTTON_WAIT_MS;
    const settleMs = opts.settleMs ?? SETTLE_MS;
    const findSegments = () => queryAll(doc, SELECTORS.segment);

    if (!present(findSegments())) {
      const opened = await openPanel(doc, timeoutMs, buttonWaitMs);
      if (!opened) {
        return fail(Code.NO_TRANSCRIPT);
      }

      const appeared = await waitFor(doc, findSegments, timeoutMs);
      if (!appeared) {
        return fail(Code.TRANSCRIPT_TIMEOUT);
      }
    }

    const settled = await settle(findSegments, settleMs, timeoutMs);
    if (!settled) {
      return fail(Code.TRANSCRIPT_TIMEOUT);
    }

    const segments = settled.map(parseSegment).filter((s) => s.text);
    if (!segments.length) {
      return fail(Code.TRANSCRIPT_EMPTY);
    }

    return { ok: true, video: { ...readVideo(doc), segments } };
  }

  // After a Shorts redirect the page may still be rendering: wait for the
  // video metadata first, then expand the description once it exists.
  async function openPanel(doc, timeoutMs, buttonWaitMs) {
    await waitFor(doc, () => query(doc, SELECTORS.metadata), timeoutMs);

    let expanded = false;
    const findButton = () => {
      const found = query(doc, SELECTORS.transcriptButton);
      if (found || expanded) {
        return found;
      }

      const expand = query(doc, SELECTORS.expandDescription);
      if (expand) {
        expanded = true;
        expand.click();
      }

      return query(doc, SELECTORS.transcriptButton);
    };

    const button = await waitFor(doc, findButton, buttonWaitMs);
    if (!button) {
      return false;
    }

    button.click();
    return true;
  }

  function waitFor(doc, find, timeoutMs) {
    const found = find();
    if (present(found)) {
      return Promise.resolve(found);
    }

    return new Promise((resolve) => {
      const done = (value) => {
        observer.disconnect();
        clearTimeout(timer);
        resolve(value);
      };

      const observer = new MutationObserver(() => {
        const result = find();
        if (present(result)) {
          done(result);
        }
      });

      const timer = setTimeout(() => done(null), timeoutMs);
      observer.observe(doc.documentElement, { childList: true, subtree: true });
    });
  }

  // Long transcripts may render in batches; wait until the count stops growing.
  // Returns null if it is still growing at the deadline.
  async function settle(find, settleMs, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let current = find();
    while (Date.now() < deadline) {
      await sleep(settleMs);
      const next = find();
      if (next.length === current.length) {
        return next;
      }

      current = next;
    }

    return null;
  }

  function parseSegment(el) {
    const time = clean(query(el, SELECTORS.timestamp)?.textContent);
    const text = clean(query(el, SELECTORS.text)?.textContent);
    return time ? { time, text } : { text };
  }

  // Prefer rendered markup: YouTube navigates in-page, so meta tags can belong to an earlier video.
  function readVideo(doc) {
    const videoId = new URL(doc.URL).searchParams.get("v");
    const meta = (name) => doc.querySelector(`meta[name="${name}"]`)?.getAttribute("content")?.trim();
    return {
      title: clean(query(doc, SELECTORS.title)?.textContent) || meta("title") || doc.title.replace(/ - YouTube$/, ""),
      url: WATCH_URL + videoId,
      videoId,
      description: clean(query(doc, SELECTORS.description)?.textContent) || meta("description") || undefined,
      language: clean(query(doc, SELECTORS.language)?.textContent) || undefined,
    };
  }

  globalThis.ACC = globalThis.ACC || {};
  globalThis.ACC.extractTranscript = extractTranscript;
})();
