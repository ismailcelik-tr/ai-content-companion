import { planTransfer, TransferMode } from "../chatgpt/transfer.js";
import { ErrorCode } from "./errors.js";

export async function deliver(prompt, title) {
  const plan = planTransfer(prompt);
  if (plan.mode === TransferMode.URL) {
    await browser.tabs.create({ url: plan.url });
    return { ok: true };
  }

  // Long-content window arrives in plan Task 6.
  return { ok: false, code: ErrorCode.UNKNOWN };
}
