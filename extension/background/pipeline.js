import { classifyUrl, PageKind } from "./page-kind.js";
import { ErrorCode, messageFor } from "./errors.js";
import { notify } from "./notify.js";
import { extractArticleFromTab, extractVideoFromTab } from "./extract.js";
import { hasYouTubeAccess, openShortsAsWatch } from "./youtube.js";
import { deliver } from "./deliver.js";
import { buildArticlePrompt, buildVideoPrompt, newNonce } from "../chatgpt/prompt-builder.js";

const KIND_ERRORS = Object.freeze({
  [PageKind.PDF]: ErrorCode.PDF,
  [PageKind.UNSUPPORTED]: ErrorCode.UNSUPPORTED_PAGE,
});

export async function runPipeline(tab) {
  try {
    const outcome = await summarize(tab);
    if (!outcome.ok) {
      await notify(messageFor(outcome.code));
    }
  } catch (error) {
    console.error(error);
    await notify(messageFor(ErrorCode.UNKNOWN));
  }
}

async function summarize(tab) {
  const { kind, videoId } = classifyUrl(tab?.url ?? "");
  const kindError = KIND_ERRORS[kind];
  if (kindError) {
    return { ok: false, code: kindError };
  }

  if (kind === PageKind.ARTICLE) {
    return summarizeArticle(tab);
  }

  if (kind === PageKind.YOUTUBE_SHORTS) {
    if (!(await hasYouTubeAccess())) {
      return { ok: false, code: ErrorCode.SHORTS_PERMISSION };
    }

    await openShortsAsWatch(tab.id, videoId);
  }

  return summarizeVideo(tab);
}

async function summarizeArticle(tab) {
  const extracted = await extractArticleFromTab(tab.id);
  if (!extracted.ok) {
    return extracted;
  }

  const { article } = extracted;
  return deliver(buildArticlePrompt(article, newNonce()), article.title);
}

async function summarizeVideo(tab) {
  const extracted = await extractVideoFromTab(tab.id);
  if (!extracted.ok) {
    return extracted;
  }

  const { video } = extracted;
  return deliver(buildVideoPrompt(video, newNonce()), video.title);
}
