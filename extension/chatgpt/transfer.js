export const CHATGPT_URL = "https://chatgpt.com/";

// Starting values; measured in Firefox against chatgpt.com (plan Task 8).
export const MAX_PREFILL_URL_LENGTH = 6000;
export const SPLIT_RECOMMEND_CHARS = 60000;

export const TransferMode = Object.freeze({
  URL: "url",
  WINDOW: "window",
});

export function prefillUrl(prompt) {
  return `${CHATGPT_URL}?q=${encodeURIComponent(prompt)}`;
}

export function planTransfer(prompt, maxUrlLength = MAX_PREFILL_URL_LENGTH) {
  const url = prefillUrl(prompt);
  if (url.length > maxUrlLength) {
    return { mode: TransferMode.WINDOW };
  }

  return { mode: TransferMode.URL, url };
}
