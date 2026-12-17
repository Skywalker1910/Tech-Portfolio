export const CHAT_MAX_MESSAGES = 6;
export const CHAT_MAX_USER_CHARS = 1_000;
export const CHAT_MAX_ASSISTANT_CHARS = 2_000;
export const CHAT_MAX_HISTORY_CHARS = 5_000;

export type ConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

// Keep the visible transcript intact and reserve the request budget for the user
// questions first. Long catalog replies can otherwise prevent the next request.
export function prepareChatHistory(messages: ConversationMessage[]): ConversationMessage[] {
  const recent = messages.slice(-CHAT_MAX_MESSAGES);
  const selected = new Map<number, ConversationMessage>();
  let remaining = CHAT_MAX_HISTORY_CHARS;

  for (let index = recent.length - 1; index >= 0; index--) {
    const message = recent[index];
    if (message.role !== "user") continue;
    const content = message.content.trim();
    if (!content || content.length > CHAT_MAX_USER_CHARS || content.length > remaining) continue;
    selected.set(index, { role: message.role, content });
    remaining -= content.length;
  }

  for (let index = recent.length - 1; index >= 0 && remaining > 0; index--) {
    const message = recent[index];
    if (message.role !== "assistant") continue;
    const content = message.content.trim().slice(0, Math.min(CHAT_MAX_ASSISTANT_CHARS, remaining)).trimEnd();
    if (!content) continue;
    selected.set(index, { role: message.role, content });
    remaining -= content.length;
  }

  return recent.flatMap((_, index) => {
    const message = selected.get(index);
    return message ? [message] : [];
  });
}
