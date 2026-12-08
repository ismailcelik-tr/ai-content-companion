export const PENDING_KEY = "pendingPrompt";
const WINDOW_KEY = "longContentWindowId";

const PAGE = "long-content/long-content.html";
const WIDTH = 520;
const HEIGHT = 560;

// storage.session survives the background event page being suspended.
// One window at a time: forgotten ones used to pile up behind the browser.
export async function openLongContent(payload) {
  await closePrevious();
  await browser.storage.session.set({ [PENDING_KEY]: payload });
  const window = await browser.windows.create({ type: "popup", url: browser.runtime.getURL(PAGE), width: WIDTH, height: HEIGHT });
  await browser.storage.session.set({ [WINDOW_KEY]: window.id });
}

async function closePrevious() {
  const { [WINDOW_KEY]: id } = await browser.storage.session.get(WINDOW_KEY);
  if (id === undefined) {
    return;
  }

  try {
    await browser.windows.remove(id);
  } catch {
    // Already closed by the user.
  }
}
