export const PENDING_KEY = "pendingPrompt";

const PAGE = "long-content/long-content.html";
const WIDTH = 520;
const HEIGHT = 560;

// storage.session survives the background event page being suspended.
export async function openLongContent(payload) {
  await browser.storage.session.set({ [PENDING_KEY]: payload });
  await browser.windows.create({ type: "popup", url: browser.runtime.getURL(PAGE), width: WIDTH, height: HEIGHT });
}
