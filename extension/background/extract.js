import { ErrorCode } from "./errors.js";

const ARTICLE_FILES = ["vendor/Readability.js", "content/article-extractor.js"];
const VIDEO_FILES = ["content/youtube-transcript.js"];

export function extractArticleFromTab(tabId) {
  return runInTab(tabId, ARTICLE_FILES, () => globalThis.ACC.extractArticle(document));
}

export function extractVideoFromTab(tabId) {
  return runInTab(tabId, VIDEO_FILES, () => globalThis.ACC.extractTranscript(document));
}

// Loads the scripts first, then calls into them: a function result is
// awaited and returned, a file's last expression is not reliable.
async function runInTab(tabId, files, func) {
  const failed = { ok: false, code: ErrorCode.INJECTION_FAILED };
  try {
    await browser.scripting.executeScript({ target: { tabId }, files });
    const [injection] = await browser.scripting.executeScript({ target: { tabId }, func });
    if (!injection || injection.error) {
      console.error("Extraction failed", injection?.error);
      return failed;
    }

    return injection.result;
  } catch (error) {
    console.error("Injection failed", error);
    return failed;
  }
}
