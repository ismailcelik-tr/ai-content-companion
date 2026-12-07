import { classifyUrl, PageKind } from "./page-kind.js";
import { ErrorCode, messageFor } from "./errors.js";
import { notify } from "./notify.js";
import { extractArticleFromTab } from "./extract.js";
import { deliver } from "./deliver.js";
import { buildArticlePrompt, newNonce } from "../chatgpt/prompt-builder.js";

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
  const { kind } = classifyUrl(tab?.url ?? "");
  const kindError = KIND_ERRORS[kind];
  if (kindError) {
    return { ok: false, code: kindError };
  }

  if (kind === PageKind.ARTICLE) {
    return summarizeArticle(tab);
  }

  return { ok: false, code: ErrorCode.UNKNOWN };
}

async function summarizeArticle(tab) {
  const extracted = await extractArticleFromTab(tab.id);
  if (!extracted.ok) {
    return extracted;
  }

  const { article } = extracted;
  return deliver(buildArticlePrompt(article, newNonce()), article.title);
}
