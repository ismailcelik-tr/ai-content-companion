import { test } from "node:test";
import assert from "node:assert/strict";
import { ErrorCode, messageFor } from "../../extension/background/errors.js";

// PDFs whose URL lacks ".pdf" open in pdf.js, where injection fails.
test("an injection failure names PDFs as a possible cause", () => {
  assert.match(messageFor(ErrorCode.INJECTION_FAILED), /PDF/);
});
