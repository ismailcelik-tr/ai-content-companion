# Glossary

- **Entry point**: Where the user starts the flow; the toolbar icon or the
  context menu item. Avoid: "trigger", "button".
- **Pipeline**: The shared flow both entry points call: detect, extract,
  build the prompt, transfer.
- **Transfer**: Moving the prompt to ChatGPT; the `?q=` address or the
  long-content window. Avoid: "sending" (sending is a separate, later step).
- **Long-content window**: The small extension window opened for content
  over the `?q=` limit; offers pasting into ChatGPT or copying in parts.
  Avoid: "popup" (confused with a toolbar popup).
- **Source block**: The untrusted page or transcript text between the
  delimiters inside the prompt.
