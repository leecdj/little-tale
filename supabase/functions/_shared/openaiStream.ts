/**
 * openaiStream.ts — pure helper (no runtime imports).
 * Parses OpenAI chat-completions SSE chunks into content tokens.
 * Stateful across reads: pass the leftover `buffer` from the previous call.
 *
 * OpenAI streams lines like:  data: {"choices":[{"delta":{"content":"x"}}]}\n\n
 * terminated by:              data: [DONE]
 */

export interface SSEParseResult {
  tokens: string[];
  done: boolean;
  /** trailing partial line to prepend to the next chunk */
  buffer: string;
}

export function parseOpenAISSE(buffer: string, chunk: string): SSEParseResult {
  const combined = buffer + chunk;
  const lines = combined.split("\n");
  // The last element may be an incomplete line — keep it for the next chunk.
  const remaining = lines.pop() ?? "";

  const tokens: string[] = [];
  let done = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) continue; // skip comments/keep-alives/blank lines
    const payload = line.slice(5).trim();
    if (payload === "[DONE]") {
      done = true;
      continue;
    }
    try {
      const obj = JSON.parse(payload);
      const content = obj?.choices?.[0]?.delta?.content;
      if (typeof content === "string" && content.length > 0) {
        tokens.push(content);
      }
    } catch {
      // A complete data line is valid compact JSON; ignore anything unparseable.
    }
  }

  return { tokens, done, buffer: remaining };
}
