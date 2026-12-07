import { enableThinking } from "../chatgpt/fill.js";
import { planTransfer, TransferMode } from "../chatgpt/transfer.js";
import { openLongContent } from "./pending.js";

export async function deliver(prompt, { title, windowId }) {
  const plan = planTransfer(prompt);
  if (plan.mode === TransferMode.URL) {
    const tab = await browser.tabs.create({ url: plan.url });
    // Not awaited: ChatGPT is already open; the busy badge need not wait for the toggle.
    enableThinking(tab.id);
    return { ok: true };
  }

  await openLongContent({ prompt, title, windowId });
  return { ok: true };
}
