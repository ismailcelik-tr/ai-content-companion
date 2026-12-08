import { fillChatGpt, FillOutcome, openChatGpt, sendPrompt } from "../chatgpt/fill.js";
import { planTransfer, TransferMode } from "../chatgpt/transfer.js";
import { ErrorCode } from "./errors.js";

const FILL_ERRORS = Object.freeze({
  [FillOutcome.NO_PERMISSION]: ErrorCode.FILL_PERMISSION,
  [FillOutcome.FAILED]: ErrorCode.FILL_FAILED,
});

export async function deliver(prompt, { windowId }) {
  const plan = planTransfer(prompt);
  if (plan.mode === TransferMode.URL) {
    const tab = await browser.tabs.create({ url: plan.url });
    // Not awaited: ChatGPT is already open; the busy badge need not wait for the send.
    sendPrompt(tab.id);
    return { ok: true };
  }

  const tab = await openChatGpt(windowId);
  const outcome = await fillChatGpt(tab.id, prompt);
  if (outcome === FillOutcome.FILLED) {
    return { ok: true };
  }

  await copy(prompt);
  return { ok: false, code: FILL_ERRORS[outcome] };
}

// The user pastes it by hand.
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    console.warn("Clipboard copy failed", error);
  }
}
