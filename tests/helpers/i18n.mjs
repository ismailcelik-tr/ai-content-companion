import { readFileSync } from "node:fs";

const ROOT = new URL("../../extension/_locales/", import.meta.url);

export function locale(lang) {
  return JSON.parse(readFileSync(new URL(`${lang}/messages.json`, ROOT), "utf8"));
}

// Firefox's getMessage: "" for unknown keys, $1… substitutions through placeholders.
export function fakeI18n(lang = "en") {
  const messages = locale(lang);
  return {
    getUILanguage: () => lang,
    getMessage(key, subs = []) {
      const entry = messages[key];
      if (!entry) {
        return "";
      }

      const values = [subs].flat().map(String);
      return entry.message.replace(/\$(\w+)\$/g, (match, name) => {
        const content = entry.placeholders?.[name.toLowerCase()]?.content ?? "";
        return content.replace(/\$(\d)/g, (m, i) => values[i - 1] ?? "");
      });
    },
  };
}
