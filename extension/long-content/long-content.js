import { PENDING_KEY } from "../background/pending.js";
import { splitPrompt } from "../chatgpt/chunker.js";
import { CHATGPT_URL, SPLIT_RECOMMEND_CHARS } from "../chatgpt/transfer.js";

const PASTE_HINT = "Kopyalandı. ChatGPT'de Cmd/Ctrl+V ile yapıştır.";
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

function render({ prompt, title }) {
  const parts = splitPrompt(prompt);
  $("source").textContent = title ?? "";
  $("stats").textContent = `${NUMBER_FORMAT.format(prompt.length)} karakter. Parçalara bölünürse ${parts.length} parça.`;

  const recommendSplit = prompt.length > SPLIT_RECOMMEND_CHARS;
  $(recommendSplit ? "split" : "single").classList.add("primary");
  if (recommendSplit) {
    $("recommend").hidden = false;
    $("recommend").textContent = "Bu boyut tek mesajda reddedilebilir ya da dosya ekine dönüşebilir. Parçalara bölmen önerilir.";
  }

  $("single").addEventListener("click", async () => {
    if (await copy(prompt)) {
      await openChatGpt();
    }
  });

  $("split").addEventListener("click", () => showParts(parts));
  $("open-chatgpt").addEventListener("click", openChatGpt);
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
    $("manual").hidden = true;
    $("status").textContent = PASTE_HINT;
    return true;
  } catch (error) {
    console.error("Clipboard write failed", error);
    showManualCopy(text);
    return false;
  }
}

function showManualCopy(text) {
  $("status").textContent = "";
  $("manual").hidden = false;
  const area = $("manual-text");
  area.value = text;
  area.focus();
  area.select();
}

// The popup window cannot hold tabs; open ChatGPT in the last normal window.
async function openChatGpt() {
  const target = await browser.windows.getLastFocused({ windowTypes: ["normal"] });
  await browser.tabs.create({ url: CHATGPT_URL, windowId: target.id });
  await browser.windows.update(target.id, { focused: true });
}
