import { classifyUrl, PageKind } from "./page-kind.js";
import { ErrorCode, messageFor } from "./errors.js";
import { notify } from "./notify.js";

const KIND_ERRORS = Object.freeze({
  [PageKind.PDF]: ErrorCode.PDF,
  [PageKind.UNSUPPORTED]: ErrorCode.UNSUPPORTED_PAGE,
});

export async function runPipeline(tab) {
  try {
    const { kind } = classifyUrl(tab?.url ?? "");
    const kindError = KIND_ERRORS[kind];
    if (kindError) {
      await notify(messageFor(kindError));
      return;
    }

    await notify(messageFor(ErrorCode.UNKNOWN));
  } catch (error) {
    console.error(error);
    await notify(messageFor(ErrorCode.UNKNOWN));
  }
}
