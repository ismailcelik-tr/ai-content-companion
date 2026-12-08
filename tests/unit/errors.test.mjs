import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { ErrorCode, messageFor } from "../../extension/background/errors.js";
import { fakeI18n } from "../helpers/i18n.mjs";

beforeEach(() => {
  globalThis.browser = { i18n: fakeI18n("en") };
});

// PDFs whose URL lacks ".pdf" open in pdf.js, where injection fails.
test("an injection failure names PDFs as a possible cause", () => {
  assert.match(messageFor(ErrorCode.INJECTION_FAILED), /PDF/);
});

test("every error code has its own message", () => {
  const unknown = messageFor(ErrorCode.UNKNOWN);
  assert.ok(unknown);
  for (const code of Object.values(ErrorCode).filter((c) => c !== ErrorCode.UNKNOWN)) {
    const message = messageFor(code);
    assert.ok(message, code);
    assert.notEqual(message, unknown, code);
  }
});

test("an unmapped code falls back to the unknown-error message", () => {
  assert.equal(messageFor("NOT_A_CODE"), messageFor(ErrorCode.UNKNOWN));
});

test("messages follow the browser language", () => {
  globalThis.browser = { i18n: fakeI18n("tr") };
  assert.match(messageFor(ErrorCode.PDF), /PDF dosyaları desteklenmiyor/);
});
