export const ErrorCode = Object.freeze({
  UNSUPPORTED_PAGE: "UNSUPPORTED_PAGE",
  PDF: "PDF",
  INSUFFICIENT_CONTENT: "INSUFFICIENT_CONTENT",
  NO_TRANSCRIPT: "NO_TRANSCRIPT",
  TRANSCRIPT_TIMEOUT: "TRANSCRIPT_TIMEOUT",
  TRANSCRIPT_EMPTY: "TRANSCRIPT_EMPTY",
  SHORTS_PERMISSION: "SHORTS_PERMISSION",
  INJECTION_FAILED: "INJECTION_FAILED",
  FILL_PERMISSION: "FILL_PERMISSION",
  FILL_FAILED: "FILL_FAILED",
  UNKNOWN: "UNKNOWN",
});

// Locale keys are "error_" + code (_locales/*/messages.json).
export function messageFor(code) {
  const known = Object.values(ErrorCode).includes(code) ? code : ErrorCode.UNKNOWN;
  return browser.i18n.getMessage(`error_${known}`);
}
