import { planTransfer, TransferMode } from "../chatgpt/transfer.js";
import { openLongContent } from "./pending.js";

export async function deliver(prompt, title) {
  const plan = planTransfer(prompt);
  if (plan.mode === TransferMode.URL) {
    await browser.tabs.create({ url: plan.url });
    return { ok: true };
  }

  await openLongContent({ prompt, title });
  return { ok: true };
}
