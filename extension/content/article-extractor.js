// Classic content script, injected again on every run: no top-level const/let/class.
(function () {
  const MIN_ARTICLE_CHARS = 300;
  const INSUFFICIENT_CONTENT = "INSUFFICIENT_CONTENT";
  // Consent walls are long enough to pass as an article; never send them.
  const CONSENT = [
    '[id*="consent" i]', '[class*="consent" i]', '[id*="cookie" i]', '[class*="cookie" i]',
    '[id^="sp_message" i]', '[aria-modal="true"]',
  ].map((selector) => `body ${selector}`).join(", ");
  const NOISE = `nav, aside, footer, header, script, style, noscript, form, [aria-hidden=true], ${CONSENT}`;
  const SKIPPED = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
  const CELLS = new Set(["TD", "TH"]);
  const BLOCKS = new Set([
    "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DIV", "DL", "DT", "FIGCAPTION", "FIGURE",
    "FOOTER", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P",
    "SECTION", "TABLE", "TR", "UL",
  ]);

  function extractArticle(doc) {
    const meta = readMeta(doc);
    const parsed = parseWithReadability(doc);
    if (parsed) {
      const text = toPlainText(parsed.content);
      if (text.length >= MIN_ARTICLE_CHARS) {
        return success("readability", doc, meta, text, parsed);
      }
    }

    const root = fallbackRoot(doc);
    const text = root ? toPlainText(root) : "";
    if (text.length < MIN_ARTICLE_CHARS) {
      return { ok: false, code: INSUFFICIENT_CONTENT };
    }

    return success("fallback", doc, meta, text, null);
  }

  function parseWithReadability(doc) {
    try {
      const copy = doc.cloneNode(true);
      copy.querySelectorAll(CONSENT).forEach((el) => el.remove());
      return new Readability(copy, { serializer: (el) => el }).parse();
    } catch (error) {
      console.warn("Readability failed", error);
      return null;
    }
  }

  function success(method, doc, meta, text, parsed) {
    return {
      ok: true,
      method,
      article: {
        title: parsed?.title || doc.title,
        url: doc.URL,
        author: parsed?.byline || meta.author,
        published: parsed?.publishedTime || meta.published,
        description: meta.description,
        siteName: parsed?.siteName || meta.siteName,
        text,
      },
    };
  }

  function readMeta(doc) {
    const content = (selector) => doc.querySelector(selector)?.getAttribute("content")?.trim() || undefined;
    return {
      author: content('meta[name="author"]'),
      published: content('meta[property="article:published_time"]') || doc.querySelector("time[datetime]")?.getAttribute("datetime") || undefined,
      description: content('meta[name="description"]') || content('meta[property="og:description"]'),
      siteName: content('meta[property="og:site_name"]'),
    };
  }

  function fallbackRoot(doc) {
    const articles = [...doc.querySelectorAll("article")];
    const longest = articles.sort((a, b) => b.textContent.length - a.textContent.length)[0];
    const root = longest || doc.querySelector("main") || doc.querySelector("[role=main]");
    if (!root) {
      return null;
    }

    const copy = root.cloneNode(true);
    copy.querySelectorAll(NOISE).forEach((el) => el.remove());
    return copy;
  }

  function toPlainText(root) {
    const blocks = [];
    let line = "";

    const flush = () => {
      const text = line.replace(/\s+/g, " ").trim();
      if (text) {
        blocks.push(text);
      }

      line = "";
    };

    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        line += node.data;
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE || SKIPPED.has(node.tagName)) {
        return;
      }

      if (node.tagName === "PRE") {
        flush();
        const code = node.textContent.replace(/^\n+|\s+$/g, "");
        if (code) {
          blocks.push(code);
        }

        return;
      }

      if (node.tagName === "BR") {
        flush();
        return;
      }

      const isBlock = BLOCKS.has(node.tagName);
      if (isBlock) {
        flush();
      }

      if (CELLS.has(node.tagName)) {
        line += " ";
      }

      node.childNodes.forEach(walk);
      if (isBlock) {
        flush();
      }
    };

    walk(root);
    flush();
    return blocks.join("\n\n");
  }

  globalThis.ACC = globalThis.ACC || {};
  globalThis.ACC.extractArticle = extractArticle;
})();
