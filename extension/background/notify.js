const TITLE = "TLDR Me";
const ICON = "icons/icon.svg";

export async function notify(message) {
  await browser.notifications.create({
    type: "basic",
    title: TITLE,
    message,
    iconUrl: browser.runtime.getURL(ICON),
  });
}
