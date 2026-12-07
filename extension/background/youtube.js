const WATCH_URL = "https://www.youtube.com/watch?v=";
const YOUTUBE_ORIGIN = "*://www.youtube.com/*";
const NAVIGATION_TIMEOUT_MS = 20000;

// Shorts have no transcript panel; the watch page does. Navigating drops
// activeTab, so scripting the new page needs the YouTube host permission.
export function hasYouTubeAccess() {
  return browser.permissions.contains({ origins: [YOUTUBE_ORIGIN] });
}

export function openShortsAsWatch(tabId, videoId) {
  return new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer);
      browser.tabs.onUpdated.removeListener(listener);
      if (error) {
        reject(error);
        return;
      }

      resolve();
    };

    const listener = (id, changeInfo) => {
      if (changeInfo.status === "complete") {
        finish();
      }
    };

    const timer = setTimeout(() => finish(new Error("Watch page did not load")), NAVIGATION_TIMEOUT_MS);
    browser.tabs.onUpdated.addListener(listener, { tabId, properties: ["status"] });
    browser.tabs.update(tabId, { url: WATCH_URL + videoId }).catch(finish);
  });
}
