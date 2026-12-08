import { runPipeline } from "./pipeline.js";

const MENU_ID = "summarize-with-chatgpt";

browser.runtime.onInstalled.addListener(async () => {
  await browser.menus.removeAll();
  browser.menus.create({ id: MENU_ID, title: browser.i18n.getMessage("summarizeWithChatGpt"), contexts: ["page"] });
});

browser.action.onClicked.addListener((tab) => {
  runPipeline(tab);
});

browser.menus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) {
    return;
  }

  runPipeline(tab);
});
