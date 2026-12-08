# Glossary

- **Entry point**: Where the user starts the flow; the toolbar icon or the
  context menu item. Avoid: "trigger", "button".
- **Pipeline**: The shared flow both entry points call: detect, extract,
  build the prompt, transfer.
- **Transfer**: Moving the prompt to ChatGPT; the `?q=` address or, for
  content over its limit, filling the composer. Avoid: "sending" (sending
  is a separate, later step).
- **Source block**: The untrusted page or transcript text between the
  delimiters inside the prompt.
