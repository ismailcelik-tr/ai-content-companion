// Starting value; measured in Firefox against chatgpt.com (plan Task 8).
export const CHUNK_MAX_CHARS = 15000;

const WIDEST_TOTAL = 999;

function header(index, total) {
  if (index === total) {
    return `PART ${index}/${total}. All parts received. Now complete the task described in part 1 using all parts.\n\n`;
  }

  return `PART ${index}/${total}. Reply only "OK ${index}/${total}" and wait for the next part.\n\n`;
}

export const WRAPPER_MAX = Math.max(header(WIDEST_TOTAL - 1, WIDEST_TOTAL).length, header(WIDEST_TOTAL, WIDEST_TOTAL).length);

export function splitPrompt(prompt, maxChars = CHUNK_MAX_CHARS) {
  if (prompt.length <= maxChars) {
    return [prompt];
  }

  const pieces = pack(prompt, maxChars);
  return pieces.map((piece, i) => header(i + 1, pieces.length) + piece);
}

function pack(text, maxChars) {
  const pieces = [];
  let current = "";

  // Split after each newline so joining the pieces restores the text exactly.
  for (const line of text.split(/(?<=\n)/)) {
    for (const segment of hardSplit(line, maxChars)) {
      if (current.length + segment.length > maxChars) {
        pieces.push(current);
        current = "";
      }

      current += segment;
    }
  }

  if (current) {
    pieces.push(current);
  }

  return pieces;
}

function hardSplit(line, maxChars) {
  const segments = [];
  for (let i = 0; i < line.length; i += maxChars) {
    segments.push(line.slice(i, i + maxChars));
  }

  return segments;
}
