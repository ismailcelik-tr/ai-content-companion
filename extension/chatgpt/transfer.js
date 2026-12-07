export const CHATGPT_URL = "https://chatgpt.com/";

// Measured 2026-12-07 in Firefox: 48000 opened, 64000 got HTTP 431.
// The limit counts cookies too; the gap below 48000 is their margin.
export const MAX_PREFILL_URL_LENGTH = 32000;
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
