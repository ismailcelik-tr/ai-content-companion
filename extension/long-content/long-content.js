import { PENDING_KEY } from "../background/pending.js";
import { splitPrompt } from "../chatgpt/chunker.js";
import { CHATGPT_URL, SPLIT_RECOMMEND_CHARS } from "../chatgpt/transfer.js";

const PASTE_HINT = "Kopyalandı. ChatGPT'de Cmd/Ctrl+V ile yapıştır.";
const COPIED_HINT = "Kopyalanan metin:";
const MANUAL_HINT = "Panoya yazılamadı. Metin aşağıda seçili; Cmd/Ctrl+C ile kopyala.";
const NUMBER_FORMAT = new Intl.NumberFormat("tr-TR");

const $ = (id) => document.getElementById(id);

const { [PENDING_KEY]: pending } = await browser.storage.session.get(PENDING_KEY);
if (pending?.prompt) {
  render(pending);
} else {
  $("stats").textContent = "Aktarılacak içerik bulunamadı. Toolbar ikonuna ya da sağ tık menüsüne tekrar tıkla.";
  $("single").disabled = true;
  $("split").disabled = true;
}

function render({ prompt, title, windowId }) {
  const parts = splitPrompt(prompt);
  const chars = `${NUMBER_FORMAT.format(prompt.length)} karakter.`;
  $("source").textContent = title ?? "";
  $("stats").textContent = parts.length > 1 ? `${chars} Parçalara bölünürse ${parts.length} parça.` : chars;
  $("split").hidden = parts.length === 1;

  const recommendSplit = prompt.length > SPLIT_RECOMMEND_CHARS;
  $(recommendSplit ? "split" : "single").classList.add("primary");
  if (recommendSplit) {
    $("recommend").hidden = false;
    $("recommend").textContent = "Bu boyut tek mesajda reddedilebilir ya da dosya ekine dönüşebilir. Parçalara bölmen önerilir.";
  }

  $("single").addEventListener("click", async () => {
    if (await copy(prompt)) {
      await openChatGpt(windowId);
    }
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
    button.textContent = `Parça ${i + 1}/${parts.length}: kopyala`;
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
    $("status").textContent = PASTE_HINT;
    showText(text, COPIED_HINT);
    return true;
  } catch (error) {
    console.error("Clipboard write failed", error);
    $("status").textContent = "";
    showText(text, MANUAL_HINT).select();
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

// Open ChatGPT in the window the user started from, never in this popup.
// Observed: getLastFocused({ windowTypes: ["normal"] }) returned this popup.
async function openChatGpt(windowId) {
  try {
    await browser.tabs.create({ url: CHATGPT_URL, windowId });
    await browser.windows.update(windowId, { focused: true });
  } catch (error) {
    console.warn("Source window unavailable", error);
    await browser.windows.create({ url: CHATGPT_URL });
  }
}
