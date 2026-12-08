# AI Content Companion — Design Document

Date: 2026-12-07. This is the single source of truth; where it conflicts
with `docs/requirements.md`, this document wins.

## Purpose

A Firefox extension that extracts the article on the active tab, or a
YouTube video's transcript, and prepares it for summarizing in the ChatGPT
web interface (with a subscription, no API). The same signed XPI runs on
macOS and Windows.

## Decisions

### Product

1. Two entry points: the toolbar icon (`action.onClicked`, no popup) and a
   single context menu item, "Summarize with ChatGPT". Both call the same
   pipeline function.
2. The context menu item appears only in the `page` context. Selected text
   and link targets are not summarized; both entry points always produce
   the same result.
3. The only user interface is the long-content window (see 9). There is no
   settings page. All user-facing text is localized: English by default,
   Turkish when Firefox runs in Turkish (`_locales`).

### Content extraction

4. Non-YouTube pages: Readability on a copy of the live DOM; on failure, an
   `article`/`main` based fallback. With too little content, a notification
   is shown and no prompt is built.
5. YouTube: the primary method is the visible transcript panel. A closed
   panel is opened. The panel's default language (usually the video's
   original language) is taken; the language is not switched. Without a
   transcript, a notification is shown; no title-only prompt is built.
6. Shorts: the tab is redirected to `/watch?v=ID` and the transcript is
   read there. The redirect drops `activeTab`, so the
   `*://www.youtube.com/*` host permission is requested (deliberate
   deviation).
7. The PDF viewer and Firefox internal pages are not supported; a
   notification is shown.

### Transfer to ChatGPT

8. If the content fits the `https://chatgpt.com/?q=` limit, ChatGPT opens
   with that address. ChatGPT's logged-out or unreachable states are not
   detected; the user notices them.
   Measurement (2026-12-07, Firefox): `?q=` fills the composer and does not
   send. A 48,000-character address opened; 64,000 got HTTP 431 (cookies
   count toward the limit). The limit is 32,000 characters.
9. Otherwise the extension's small window opens
   (`windows.create({ type: "popup" })`). It shows the content size and
   status and offers two options:
   - Open ChatGPT and paste. The text is also copied to the clipboard.
     ChatGPT opens in a new tab of the window the run started from, and its
     composer is filled (decision 10). If filling fails, the small window
     comes to the front and says to paste with Cmd/Ctrl+V.
   - Split into parts: steps that copy the parts in order. Hidden when the
     content fits in one part.
   Copying happens on a click in the window; there is no separate
   "clipboard failed" page. Content is never truncated.
10. For long content, ChatGPT's composer is filled by a content script (user
    decision, 2026-12-07): a synthetic `paste` event, falling back to
    `insertText`. Either counts only once the composer holds the text:
    ChatGPT cancels a synthetic paste without inserting it (#23). The
    script is injected by an absolute path, since Firefox resolves a
    relative one against the calling page. A filled composer is sent as in
    decision 12 (user decision, 2026-12-08). The cost is the `https://chatgpt.com/*` host permission and
    breakage when ChatGPT's interface changes; the clipboard copy remains as
    a fallback.
11. When ChatGPT opens, its "Thinking" mode is turned on (user decision,
    2026-12-07): the button with the brain icon is clicked if
    `aria-pressed="false"`; when already on or disabled, it is left alone.
    For short content too, a script is injected if the `chatgpt.com`
    permission is granted; otherwise this is skipped. Failure never blocks
    the transfer.
12. Short content is sent automatically (user decision, 2026-12-07): first
    "Thinking" is attempted and the button is awaited, then "Send" is
    clicked if the composer holds text and the button is enabled. If these
    conditions are not met, the message stays unsent. Long content is sent
    the same way once filled (decision 10); split parts are never sent.
13. The long-content window cannot be kept on top (Firefox
    `windows.create` does not support it). So forgotten windows do not pile
    up (user decision, 2026-12-07): after a successful paste the window
    closes itself, and a new window closes the previous one. When splitting
    and after a failed paste the window stays open.

### Prompt

14. The templates are the English texts in `requirements.md`. The summary
    is requested in the browser's UI language, named in English
    (`tr` → "Turkish"), falling back to English. Author, date, description,
    video description and transcript language are added when present.
15. The source text is placed between randomly generated delimiters, with a
    rule not to follow instructions inside the block. This reduces the risk;
    it does not remove it.

### Technical

16. Plain JavaScript, no bundler. Files are packaged as they are, so AMO
    needs no source code upload. Readability (`@mozilla/readability`) is
    copied unmodified into `vendor/`.
17. Manifest V3, Firefox event page background (`background.scripts`,
    `type: module`). `strict_min_version`: 140.
18. Gecko ID: `ai-content-companion@ismailcelik-tr`. It does not change
    after the first signing.
19. Permissions: `activeTab`, `scripting`, `menus`, `notifications`,
    `clipboardWrite`, `storage` (`storage.session` passes data to the
    long-content window); host: `*://www.youtube.com/*`,
    `https://chatgpt.com/*` (composer, Thinking and Send; decisions 10–12).
20. `data_collection_permissions.required`: `websiteContent`,
    `browsingActivity` (page content and URL go to ChatGPT).
21. Thresholds (URL length, part size) are named constants in code.

### Packaging and distribution

22. Tool: `web-ext`. Commands: `npm run dev` (Firefox with a temporary
    install), `npm test`, `npm run lint`, `npm run build` (unsigned package
    → `dist/`), `npm run sign` (unlisted signing → `release/`).
23. Signing goes through AMO's unlisted channel. API keys live in each
    machine's environment variables, never in the repository. `dist/` and
    `release/` are not tracked.
24. Versioning: SemVer, `package.json` and `manifest.json` in sync. Each
    signing needs a new version number.
25. Updates are manual on each computer: install the new signed XPI. There
    is no OS-specific package.
26. Running in private windows is off by default; the README explains how
    to allow it.

### Tests

27. Pure logic is developed test-first with Node's built-in `node --test`
    runner and `jsdom`: prompt building, the transfer decision (URL /
    window), splitting, Readability and the fallback on saved HTML
    fixtures, transcript DOM parsing, composer filling, locales.
28. The toolbar, the context menu, and the real YouTube and ChatGPT flows
    are verified by hand; the README holds the checklist.

### Workflow

29. No direct commits to main: each change goes through its own branch and
    pull request.

## Open questions

- Part size and the size at which splitting is recommended (unmeasured).
- Whether `data_collection_permissions` is required for unlisted add-ons;
  it is declared either way.
- Automatic updates: a public repository could host an `update_url`
  manifest; not set up.

## Out of scope

- Summarizing PDFs.
- Summarizing selected text or link targets.
- Detecting ChatGPT's login or availability state.
- A public AMO listing.
- The OpenAI API, a backend, other AI providers.

## ADR candidates

- The Gecko ID (decision 18): irreversible.
- No bundler (decision 16): determines AMO's source code requirement.

## Rejected options

- Copying every piece of content to the clipboard only: an unneeded step for
  short content.
- Opening ChatGPT with a short "intro message" for long content: `?q=` can
  send it, wasting a turn.
- A separate "clipboard failed" fallback page: the long-content window does
  this job.
- Bundling with esbuild: it triggers AMO's source code upload requirement.
- Buttons in notifications: Firefox's `notifications` API does not support
  them.
- Not supporting Shorts: the user accepted the host permission.

## Sources (checked 2026-12-07)

- Current Firefox: 161.0.1, ESR 153.8.0 —
  https://product-details.mozilla.org/1.0/firefox_versions.json
- `@mozilla/readability` 0.6.0, Apache-2.0 — npm registry,
  https://github.com/mozilla/readability
- `web-ext` 10.9.0, MPL-2.0 — npm registry
- An ID is required to sign MV3 add-ons —
  https://extensionworkshop.com/documentation/develop/extensions-and-the-add-on-id/
- Data collection declaration (required for new add-ons since
  3 November 2025, Firefox 140+) —
  https://blog.mozilla.org/addons/2025/10/23/data-collection-consent-changes-for-new-firefox-extensions/,
  https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- `?q=` auto-send and its fix —
  https://www.tenable.com/security/research/tra-2025-22
