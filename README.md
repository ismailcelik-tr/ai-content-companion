# AI Content Companion

A Firefox extension that extracts the article on the active tab, or a YouTube video's transcript, and prepares it for summarizing in the ChatGPT web interface. It does not use the OpenAI API: it works through `chatgpt.com` with your existing ChatGPT account.

- **Toolbar icon** or **right-click on a page → "Summarize with ChatGPT"**: both do the same thing.
- Short content opens `https://chatgpt.com/?q=…`; the extension turns on "Thinking" and sends the message.
- Content that does not fit in a ChatGPT link opens a small window: open ChatGPT and paste the text into the composer, or split it into parts. Long content is never sent automatically.
- The interface is in English, or Turkish when Firefox runs in Turkish. ChatGPT is asked to write the summary in Firefox's language.

Design decisions: [`docs/superpowers/specs/2026-12-07-ai-content-companion-design.md`](docs/superpowers/specs/2026-12-07-ai-content-companion-design.md).

> **Disclaimer.** This is an independent personal project, not affiliated with or endorsed by OpenAI, Google or YouTube. It relies on undocumented behavior of the ChatGPT and YouTube web interfaces (the `?q=` address, the composer, the Thinking and Send buttons, the transcript panel), which can change or break at any time. Automating the ChatGPT interface may conflict with OpenAI's terms of use; use it at your own risk.

## Privacy

- There is no backend. Page text and URLs go only to `chatgpt.com`, in your own browser, when you click the icon or the menu item.
- Nothing runs on a page before you click. The extension requests access to `www.youtube.com` (Shorts) and `chatgpt.com` (filling the composer, Thinking, Send).
- Firefox shows the data collection declaration at install time: website content and browsing activity, because both are sent to ChatGPT.
- Page text is treated as untrusted: it is wrapped in randomly delimited blocks, and ChatGPT is told not to follow instructions inside them.

## Requirements

- Firefox 140 or later (desktop; the Release channel is enough).
- Node.js 22 or later for development.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs the development dependencies. |
| `npm test` | Runs the unit tests. |
| `npm run lint` | Validates the manifest and code with `web-ext lint`. |
| `npm run dev` | Opens the extension in a temporary Firefox profile and reloads it on file changes. |
| `npm run build` | Builds the unsigned package `dist/ai_content_companion-<version>.zip`; this is also the file uploaded to AMO. |
| `npm run sign` | Signs the package on AMO's unlisted channel and downloads the signed `.xpi` into `release/`. |
| `npm run vendor` | Copies Readability unmodified from `node_modules` into `extension/vendor/` (after an upgrade). |

`dist/` and `release/` are not tracked.

## Development install

### Temporary install (recommended: your own profile, logged in to ChatGPT)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select `extension/manifest.json` in the repository.
4. The extension stays installed until Firefox quits.

### Reloading

After changing the code, click **Reload** on the extension's card on the same page. Open tabs need no reload: scripts are injected afresh on every click.

### `npm run dev`

`web-ext run` opens a fresh, temporary profile every time, which is not logged in to ChatGPT. It is enough for a quick check; use the temporary install to try the ChatGPT flow.

### Trying the toolbar and the context menu

1. Open a news page and click the toolbar icon → ChatGPT opens in a new tab.
2. Right-click an empty spot on the same page → **Summarize with ChatGPT** → the same result.
3. Debugging: `about:debugging` → **Inspect** on the extension's card → Console. Background errors appear there.

The full checklist is under [Manual verification](#manual-verification).

## Permanent install

Firefox Release installs **only Mozilla-signed** add-ons permanently; an unsigned `.zip`/`.xpi` can only be loaded temporarily. Get a signed `.xpi` first through [Signing](#signing-unlisted). The same file works on macOS, Windows and Linux.

1. Firefox menu (☰) → **Add-ons and themes** (`Cmd+Shift+A` on macOS, `Ctrl+Shift+A` on Windows), or `about:addons`.
2. Choose **Extensions** on the left.
3. Gear (⚙) at the top right → **Install Add-on From File…**.
4. Select the signed `.xpi` and confirm the permission prompt, which includes the data collection declaration.
5. Alternatively, drag the `.xpi` onto a Firefox window.

### Several computers and updates

- Copy the signed `.xpi` to each computer however you like and install it as above.
- **Updates are manual.** The extension has no `update_url`. Install the new version's signed `.xpi` the same way; Firefox recognizes it as an update because the add-on ID is the same.
- The installed version is shown in `about:addons` → AI Content Companion.

## Signing (unlisted)

Unlisted signing has Mozilla sign the add-on without listing it publicly on AMO. The add-on goes through automated review, and the signed `.xpi` is given only to you.

> **Forks:** add-on IDs are unique on AMO. Change `browser_specific_settings.gecko.id` in `extension/manifest.json` to an ID of your own before your first signing.

### 1. AMO developer account

1. Go to https://addons.mozilla.org/developers/.
2. Sign in with a Mozilla account (or create one).
3. Accept the developer agreement on first sign-in.

### 2a. Signing in the web interface

1. `npm run build` → `dist/ai_content_companion-<version>.zip`.
2. Developer Hub → **Submit a New Add-on** (first version), or **Upload New Version** on the add-on's page.
3. For distribution choose **On your own** (self-distribution / unlisted). Do not choose **On this site**; that lists the add-on publicly.
4. Upload the `.zip`. If asked for source code, answer "No": the package consists of unminified, unbundled files.
5. When automated validation finishes, download the signed `.xpi`.

### 2b. Signing from the command line

1. https://addons.mozilla.org/developers/addon/api/key/ → generate API credentials. Note the **JWT issuer** and the **JWT secret**.
2. Pass them as environment variables for that terminal session only, **never in a file in the repository**:
   - macOS / Linux (zsh, bash):
     ```sh
     export WEB_EXT_API_KEY='user:12345:678'
     export WEB_EXT_API_SECRET='…'
     npm run sign
     ```
   - Windows (PowerShell):
     ```powershell
     $env:WEB_EXT_API_KEY = 'user:12345:678'
     $env:WEB_EXT_API_SECRET = '…'
     npm run sign
     ```
3. The signed `.xpi` lands in `release/`.

The API secret is a password: never commit it, `.env` files included.

### Releasing a new version

1. Bump the version: `npm version patch` (or `minor`/`major`). This updates `package.json` and `extension/manifest.json` together and creates a commit and a tag.
2. AMO never accepts the same version number twice; every signing needs a new one.
3. Sign with 2a or 2b and install the new `.xpi` on each computer.

## Manual verification

These flows need a browser and a ChatGPT session, so they are not tested automatically. Check them before each release:

| # | Scenario | Expected |
|---|---|---|
| 1 | Short news page, toolbar icon | ChatGPT opens in a new tab, "Thinking" turns on, the message is sent. |
| 2 | Same page, right-click → Summarize with ChatGPT | Same prompt as 1. |
| 3 | Long technical article | The long-content window opens. "Open ChatGPT and paste": ChatGPT opens in the main window, the text sits in the composer (or as an attachment), unsent; the window closes itself. When copying in parts, the window stays open. A new long-content window closes the previous one. The text ends with `<<<END_SOURCE …>>>`. |
| 4 | Page full of ads and menus | No menus, ads or cookie text in the prompt. |
| 5 | Page rendered by JavaScript (click after it loads) | The content arrives. |
| 6 | YouTube video with manual captions | The transcript arrives with timestamps. |
| 7 | Video with auto-generated captions | The transcript arrives. The classic panel shows the language as "(auto-generated)"; the newer panel ("Bu videoda" in Turkish) shows no language, and the prompt has no language line. |
| 8 | Video without captions | "no transcript" notification; ChatGPT does not open. |
| 9 | Video longer than an hour | Long-content window; the transcript is complete. |
| 10 | YouTube Shorts | The tab switches to the watch page; the transcript arrives. |
| 11 | `about:addons`, or a PDF whose address ends in `.pdf` | "not supported" notification. |
| 12 | A PDF whose address does not end in `.pdf` (e.g. `arxiv.org/pdf/…`) | "Could not read… PDFs are not supported" notification. |
| 13 | With the transcript panel open, switch to another video inside YouTube and click the icon | The new video's transcript arrives, not the old one. |
| 14 | Click the icon twice quickly | One ChatGPT tab opens; the icon shows "…" while working. |
| 15 | Repeat 1 and 3 with "Thinking" off in ChatGPT | "Thinking" is on when ChatGPT opens; if it was already on, it stays on. |
| 16 | Repeat 1 with Firefox in Turkish and in English | The interface and the requested summary language follow Firefox's language. |

## Known limitations

- **`?q=` is undocumented.** OpenAI may change or remove it, and whether it sends the message may change too.
- **YouTube's interface can change.** The transcript is read from YouTube's visible transcript panel. Its selectors are collected in the `SELECTORS` object in `extension/content/youtube-transcript.js`; when YouTube changes, only that needs updating.
- **Prompt injection risk is reduced, not removed.** Page text goes into a randomly delimited block, and the model is told not to follow instructions inside it. A malicious page may still try to influence the model.
- PDFs, Firefox internal pages and Mozilla sites (`addons.mozilla.org` and others) are not supported. PDFs whose address does not end in `.pdf` get the generic "Could not read" message.
- Cookie and consent walls are stripped: elements whose `id` or `class` contains `cookie` or `consent` are removed. Real content named that way (a cookie recipe box) is removed too.
- A logged-out or unreachable ChatGPT is not detected; you see it in the ChatGPT tab.
- Selected text and link targets are not summarized; the whole page is always processed.
- Very long content may exceed ChatGPT's message limit; the window then recommends splitting.
- **Filling the ChatGPT composer can break.** For long content the extension fills ChatGPT's composer; if ChatGPT's interface changes, this stops working. The text is always copied to the clipboard as well, so you can paste it with Cmd/Ctrl+V. The selectors are in `extension/content/chatgpt-fill.js`.
- **Filling fails while ChatGPT holds an unsent draft.** A `?q=` prompt can remain as the new chat's draft even after it is sent; clear the composer and paste with Cmd/Ctrl+V.
- **Turning on "Thinking" can break.** The button is found by its brain icon; if ChatGPT changes the icon or the button, the mode stays off and the transfer is unaffected. Without the `chatgpt.com` permission the mode is not turned on.
- **Automatic sending can break.** For short content the Send button is found by `type="submit"` and its icon class. If it is not found, does not become clickable within 10 seconds, or the `chatgpt.com` permission is off, the message stays unsent in the composer.

## Troubleshooting

| Symptom | Fix |
|---|---|
| No notification (macOS) | System Settings → Notifications → Firefox → allow notifications. |
| No notification (Windows) | Settings → System → Notifications → turn on Firefox. |
| The icon does nothing in a private window | `about:addons` → AI Content Companion → **Run in Private Windows** → Allow. |
| "Automatic pasting needs the chatgpt.com permission" | `about:addons` → AI Content Companion → **Permissions** → turn on `chatgpt.com`. |
| "Shorts need the YouTube permission" | `about:addons` → AI Content Companion → **Permissions** → turn on `www.youtube.com`. |
| "Could not read the page content" | Reload the page and try again. |
| "The transcript panel did not open or load" | Reload the video. If it persists, YouTube's interface has changed and `SELECTORS` needs updating. |
| "corrupt or unverified" when installing the `.xpi` | The file is unsigned. Firefox Release installs only signed add-ons permanently; see [Signing](#signing-unlisted). |
| Copying fails in the long-content window | The window shows the text selected in a box; copy it with Cmd/Ctrl+C. |

## License

[MIT](LICENSE). The bundled [Readability](https://github.com/mozilla/readability) library is licensed under Apache-2.0; see `extension/vendor/LICENSE.md`.
