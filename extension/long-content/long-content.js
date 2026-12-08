import { PENDING_KEY } from "../background/pending.js";
import { splitPrompt } from "../chatgpt/chunker.js";
import { SPLIT_RECOMMEND_CHARS } from "../chatgpt/transfer.js";
import { fillChatGpt, FillOutcome, openChatGpt } from "../chatgpt/fill.js";

const t = (key, subs) => browser.i18n.getMessage(key, subs);
const FILL_STATUS = Object.freeze({
  [FillOutcome.FILLED]: t("longContentFilled"),
  [FillOutcome.NO_PERMISSION]: t("longContentNoPermission"),
  [FillOutcome.FAILED]: t("longContentFillFailed"),
});
const NUMBER_FORMAT = new Intl.NumberFormat(browser.i18n.getUILanguage());

const $ = (id) => document.getElementById(id);

document.documentElement.lang = browser.i18n.getUILanguage();
document.querySelectorAll("[data-i18n]").forEach((el) => {
  el.textContent = t(el.dataset.i18n);
});

const { [PENDING_KEY]: pending } = await browser.storage.session.get(PENDING_KEY);
if (pending?.prompt) {
  render(pending);
} else {
  $("stats").textContent = t("longContentNothingPending");
  $("single").disabled = true;
  $("split").disabled = true;
}

function render({ prompt, title, windowId }) {
  const parts = splitPrompt(prompt);
  const count = NUMBER_FORMAT.format(prompt.length);
  $("source").textContent = title ?? "";
  $("stats").textContent = parts.length > 1 ? t("longContentCharsWithParts", [count, String(parts.length)]) : t("longContentChars", count);
  $("split").hidden = parts.length === 1;

  const recommendSplit = prompt.length > SPLIT_RECOMMEND_CHARS;
  $(recommendSplit ? "split" : "single").classList.add("primary");
  if (recommendSplit) {
    $("recommend").hidden = false;
    $("recommend").textContent = t("longContentRecommendSplit");
  }

  // The clipboard copy stays as a fallback for a failed fill.
  $("single").addEventListener("click", async () => {
    const copied = await copy(prompt);
    $("status").textContent = t("longContentFilling");
    const tab = await openChatGpt(windowId);
    const outcome = await fillChatGpt(tab.id, prompt);
    $("status").textContent = copied || outcome === FillOutcome.FILLED ? FILL_STATUS[outcome] : "";
    const popup = await browser.windows.getCurrent();
    if (outcome === FillOutcome.FILLED) {
      await browser.windows.remove(popup.id);
      return;
    }

    await browser.windows.update(popup.id, { focused: true });
  });

  $("split").addEventListener("click", () => showParts(parts));
  $("open-chatgpt").addEventListener("click", () => openChatGpt(windowId));
}

function showParts(parts) {
  $("parts").hidden = false;
  const list = $("part-list");
  list.replaceChildren();

  parts.forEach((part, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = t("longContentPartButton", [String(i + 1), String(parts.length)]);
    button.addEventListener("click", async () => {
      if (await copy(part)) {
        button.classList.add("copied");
      }
    });

    const item = document.createElement("li");
    item.append(button);
    list.append(item);
  });
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    $("status").textContent = t("longContentPasteHint");
    showText(text, t("longContentCopiedHint"));
    return true;
  } catch (error) {
    console.error("Clipboard write failed", error);
    $("status").textContent = "";
    showText(text, t("longContentManualHint")).select();
    return false;
  }
}

function showText(text, hint) {
  $("text-box").hidden = false;
  $("text-hint").textContent = hint;
  const area = $("text");
  area.value = text;
  area.scrollTop = 0;
  return area;
}
