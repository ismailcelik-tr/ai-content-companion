export const PageKind = Object.freeze({
  ARTICLE: "article",
  YOUTUBE_WATCH: "youtube-watch",
  YOUTUBE_SHORTS: "youtube-shorts",
  PDF: "pdf",
  UNSUPPORTED: "unsupported",
});

const WEB_PROTOCOLS = new Set(["http:", "https:"]);

// Firefox blocks extension scripts on these hosts.
const RESTRICTED_HOSTS = new Set(["addons.mozilla.org", "accounts.firefox.com", "support.mozilla.org"]);

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const SHORTS_PATH = /^\/shorts\/([^/]+)/;

export function classifyUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { kind: PageKind.UNSUPPORTED };
  }

  if (!WEB_PROTOCOLS.has(parsed.protocol) || RESTRICTED_HOSTS.has(parsed.hostname)) {
    return { kind: PageKind.UNSUPPORTED };
  }

  if (YOUTUBE_HOSTS.has(parsed.hostname)) {
    return classifyYouTube(parsed);
  }

  if (parsed.pathname.toLowerCase().endsWith(".pdf")) {
    return { kind: PageKind.PDF };
  }

  return { kind: PageKind.ARTICLE };
}

function classifyYouTube(parsed) {
  if (parsed.pathname === "/watch") {
    const videoId = parsed.searchParams.get("v");
    if (VIDEO_ID.test(videoId ?? "")) {
      return { kind: PageKind.YOUTUBE_WATCH, videoId };
    }

    return { kind: PageKind.UNSUPPORTED };
  }

  const shorts = SHORTS_PATH.exec(parsed.pathname);
  if (shorts && VIDEO_ID.test(shorts[1])) {
    return { kind: PageKind.YOUTUBE_SHORTS, videoId: shorts[1] };
  }

  return { kind: PageKind.UNSUPPORTED };
}
