export type AssistantRole = "user" | "assistant";

export type AssistantMessage = {
  id: string;
  role: AssistantRole;
  content: string;
  fresh: boolean;
};

export type AssistantFailure = "planRequired" | "unavailable" | "sessionExpired" | "stopped" | "offline";

export const messageMaxLength = 2000;

const historyMaxMessages = 20;

export type HistoryEntry = { role: AssistantRole; content: string };

export function buildHistory(messages: readonly AssistantMessage[]): HistoryEntry[] {
  return messages
    .map(({ role, content }) => ({ role, content: content.trim().slice(0, messageMaxLength) }))
    .filter(({ content }) => content !== "")
    .slice(-historyMaxMessages);
}

export function toAssistantFailure(status: number, code: string | null): AssistantFailure {
  if (status === 401) return "sessionExpired";
  if (code === "plan_required") return "planRequired";

  return "unavailable";
}

export type Segment = { kind: "text" | "strong" | "code"; words: string[] };

export type ReplyBlock =
  | { kind: "paragraph"; heading: boolean; lines: Segment[][] }
  | { kind: "list"; ordered: boolean; items: Segment[][] }
  | { kind: "table"; head: Segment[][]; rows: Segment[][][] };

const inlinePattern = /(\*\*[^*]+\*\*|`[^`]+`)/;
const bulletPattern = /^\s*[-*•]\s+/;
const numberPattern = /^\s*\d+[.)]\s+/;
const headingPattern = /^\s*#{1,6}\s+/;
const tableDividerPattern = /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*(:?-{2,}:?)?\s*$/;

function splitWords(text: string): string[] {
  return text.match(/\s*\S+\s*/g) ?? [];
}

export function parseInline(text: string): Segment[] {
  return text
    .split(inlinePattern)
    .filter((part) => part !== "")
    .map((part): Segment => {
      if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
        return { kind: "strong", words: splitWords(part.slice(2, -2)) };
      }
      if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
        return { kind: "code", words: [part.slice(1, -1)] };
      }

      return { kind: "text", words: splitWords(part) };
    })
    .filter((segment) => segment.words.length > 0);
}

function tableCells(line: string): Segment[][] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => parseInline(cell.trim()));
}

export function parseReply(reply: string): ReplyBlock[] {
  const lines = reply.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReplyBlock[] = [];
  let openBlock: ReplyBlock | null = null;
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === "") {
      openBlock = null;
      index += 1;
      continue;
    }

    if (line.trim().startsWith("|") && tableDividerPattern.test(lines[index + 1] ?? "")) {
      const rows: Segment[][][] = [];
      let next = index + 2;
      while (next < lines.length && lines[next].trim().startsWith("|")) {
        rows.push(tableCells(lines[next]));
        next += 1;
      }
      blocks.push({ kind: "table", head: tableCells(line), rows });
      openBlock = null;
      index = next;
      continue;
    }

    const ordered = numberPattern.test(line);
    if (ordered || bulletPattern.test(line)) {
      const item = parseInline(line.replace(ordered ? numberPattern : bulletPattern, ""));
      if (openBlock?.kind === "list" && openBlock.ordered === ordered) {
        openBlock.items.push(item);
      } else {
        openBlock = { kind: "list", ordered, items: [item] };
        blocks.push(openBlock);
      }
      index += 1;
      continue;
    }

    if (headingPattern.test(line)) {
      blocks.push({ kind: "paragraph", heading: true, lines: [parseInline(line.replace(headingPattern, ""))] });
      openBlock = null;
      index += 1;
      continue;
    }

    if (openBlock?.kind === "paragraph") {
      openBlock.lines.push(parseInline(line.trim()));
    } else {
      openBlock = { kind: "paragraph", heading: false, lines: [parseInline(line.trim())] };
      blocks.push(openBlock);
    }
    index += 1;
  }

  return blocks;
}

function segmentsOf(block: ReplyBlock): Segment[][] {
  if (block.kind === "paragraph") return block.lines;
  if (block.kind === "list") return block.items;

  return [...block.head, ...block.rows.flat()];
}

export function countWords(blocks: readonly ReplyBlock[]): number {
  return blocks
    .flatMap(segmentsOf)
    .flat()
    .reduce((total, segment) => total + segment.words.length, 0);
}

export function limitBlocks(blocks: readonly ReplyBlock[], limit: number): ReplyBlock[] {
  let remaining = limit;

  function take(segments: Segment[]): Segment[] {
    return segments.flatMap((segment) => {
      const words = segment.words.slice(0, Math.max(0, remaining));
      remaining -= words.length;

      return words.length > 0 ? [{ ...segment, words }] : [];
    });
  }

  return blocks.flatMap((block): ReplyBlock[] => {
    if (remaining <= 0) return [];
    if (block.kind === "paragraph") {
      return [{ ...block, lines: block.lines.map(take).filter((line) => line.length > 0) }];
    }
    if (block.kind === "list") {
      return [{ ...block, items: block.items.map(take).filter((item) => item.length > 0) }];
    }
    const head = block.head.map(take);
    const rows = block.rows.flatMap((row) => (remaining > 0 ? [row.map(take)] : []));

    return [{ ...block, head, rows }];
  });
}

const revealTicks = 60;

export function revealStep(totalWords: number): number {
  return Math.max(1, Math.ceil(totalWords / revealTicks));
}

export type Conversation = {
  id: string;
  title: string;
  messages: AssistantMessage[];
  sessionId: string | null;
  pending: boolean;
  failure: AssistantFailure | null;
  updatedAt: number;
};

export type ChatState = { conversations: Conversation[]; activeId: string | null };

export type ChatAction =
  | { type: "asked"; conversationId: string; message: AssistantMessage; at: number }
  | { type: "retried"; conversationId: string }
  | { type: "replied"; conversationId: string; message: AssistantMessage; sessionId: string; at: number }
  | { type: "failed"; conversationId: string; failure: AssistantFailure }
  | { type: "selected"; conversationId: string | null }
  | { type: "removed"; conversationId: string }
  | { type: "shown"; messageId: string }
  | { type: "cleared" };

export const emptyChatState: ChatState = { conversations: [], activeId: null };

const titleMaxLength = 80;

export function conversationTitle(content: string): string {
  return content.replace(/\s+/g, " ").trim().slice(0, titleMaxLength);
}

function changeConversation(
  state: ChatState,
  conversationId: string,
  change: (conversation: Conversation) => Conversation,
): ChatState {
  return {
    ...state,
    conversations: state.conversations.map((conversation) =>
      conversation.id === conversationId ? change(conversation) : conversation,
    ),
  };
}

function moveToTop(state: ChatState, conversationId: string): ChatState {
  const moved = state.conversations.filter((conversation) => conversation.id === conversationId);
  const others = state.conversations.filter((conversation) => conversation.id !== conversationId);

  return { ...state, conversations: [...moved, ...others] };
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "asked": {
      const { conversationId, message, at } = action;
      const existing = state.conversations.find((conversation) => conversation.id === conversationId);
      const conversation: Conversation = {
        id: conversationId,
        title: existing?.title ?? conversationTitle(message.content),
        messages: [...(existing?.messages ?? []).map((previous) => ({ ...previous, fresh: false })), message],
        sessionId: existing?.sessionId ?? null,
        pending: true,
        failure: null,
        updatedAt: at,
      };
      const others = state.conversations.filter((other) => other.id !== conversationId);

      return { conversations: [conversation, ...others], activeId: conversationId };
    }
    case "retried":
      return changeConversation(state, action.conversationId, (conversation) => ({
        ...conversation,
        pending: true,
        failure: null,
      }));
    case "replied": {
      const changed = changeConversation(state, action.conversationId, (conversation) => ({
        ...conversation,
        messages: [...conversation.messages, action.message],
        sessionId: action.sessionId,
        pending: false,
        updatedAt: action.at,
      }));

      return moveToTop(changed, action.conversationId);
    }
    case "failed":
      return changeConversation(state, action.conversationId, (conversation) => ({
        ...conversation,
        pending: false,
        failure: action.failure,
      }));
    case "selected": {
      const known = state.conversations.some((conversation) => conversation.id === action.conversationId);

      return { ...state, activeId: known ? action.conversationId : null };
    }
    case "removed":
      return {
        conversations: state.conversations.filter((conversation) => conversation.id !== action.conversationId),
        activeId: state.activeId === action.conversationId ? null : state.activeId,
      };
    case "shown":
      return {
        ...state,
        conversations: state.conversations.map((conversation) =>
          conversation.messages.some((message) => message.id === action.messageId && message.fresh)
            ? {
                ...conversation,
                messages: conversation.messages.map((message) =>
                  message.id === action.messageId ? { ...message, fresh: false } : message,
                ),
              }
            : conversation,
        ),
      };
    case "cleared":
      return emptyChatState;
  }
}
