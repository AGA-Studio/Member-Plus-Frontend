import { describe, expect, it } from "vitest";
import {
  buildHistory,
  chatReducer,
  conversationTitle,
  countWords,
  emptyChatState,
  limitBlocks,
  messageMaxLength,
  parseInline,
  parseReply,
  revealStep,
  toAssistantFailure,
  type AssistantMessage,
  type ChatAction,
} from "./assistant";

function message(index: number, content = `mensaje ${index}`): AssistantMessage {
  return { id: String(index), role: index % 2 === 0 ? "user" : "assistant", content, fresh: false };
}

describe("buildHistory", () => {
  it("keeps the last twenty messages in order, ending with the new question", () => {
    const messages = Array.from({ length: 25 }, (_, index) => message(index));
    const history = buildHistory(messages);

    expect(history).toHaveLength(20);
    expect(history[0]).toEqual({ role: "assistant", content: "mensaje 5" });
    expect(history.at(-1)).toEqual({ role: "user", content: "mensaje 24" });
  });

  it("cuts a long reply to what the API accepts and drops empty messages", () => {
    const history = buildHistory([message(1, "a".repeat(messageMaxLength + 50)), message(2, "   "), message(4, " hola ")]);

    expect(history.map((entry) => entry.content.length)).toEqual([messageMaxLength, 4]);
  });
});

describe("toAssistantFailure", () => {
  it.each([
    [401, null, "sessionExpired"],
    [403, "plan_required", "planRequired"],
    [403, null, "unavailable"],
    [503, "ai_unavailable", "unavailable"],
    [422, null, "unavailable"],
  ] as const)("reads %i %s as %s", (status, code, failure) => {
    expect(toAssistantFailure(status, code)).toBe(failure);
  });
});

describe("parseInline", () => {
  it("separates bold and code from plain words", () => {
    expect(parseInline("La tarjeta `MP-4F7K2` es **Oro puro**.")).toEqual([
      { kind: "text", words: ["La ", "tarjeta "] },
      { kind: "code", words: ["MP-4F7K2"] },
      { kind: "text", words: [" es "] },
      { kind: "strong", words: ["Oro ", "puro"] },
      { kind: "text", words: ["."] },
    ]);
  });

  it("keeps unmatched marks as text", () => {
    expect(parseInline("2 ** 3")).toEqual([{ kind: "text", words: ["2 ", "** ", "3"] }]);
  });
});

describe("parseReply", () => {
  it("builds paragraphs, headings, lists and tables", () => {
    const blocks = parseReply(
      "## Resumen\r\nVas bien.\nSigue así.\n\n- Uno\n- Dos\n1. Primero\n2) Segundo\n\n| Nivel | Clientes |\n| --- | ---: |\n| Oro | 3 |\n| Plata | 5 |\nFin",
    );

    expect(blocks.map((block) => block.kind)).toEqual(["paragraph", "paragraph", "list", "list", "table", "paragraph"]);
    expect(blocks[0]).toMatchObject({ heading: true });
    expect(blocks[1]).toMatchObject({ heading: false, lines: [expect.anything(), expect.anything()] });
    expect(blocks[2]).toMatchObject({ ordered: false, items: [expect.anything(), expect.anything()] });
    expect(blocks[3]).toMatchObject({ ordered: true });
    expect(blocks[4]).toMatchObject({ head: [expect.anything(), expect.anything()], rows: [expect.anything(), expect.anything()] });
  });

  it("reads a pipe line without a divider as text", () => {
    expect(parseReply("| no es tabla |").map((block) => block.kind)).toEqual(["paragraph"]);
  });

  it("counts the words of every block", () => {
    expect(countWords(parseReply("Hola mundo\n- uno dos\n\n| a |\n| --- |\n| b c |"))).toBe(7);
    expect(countWords([])).toBe(0);
  });
});

describe("revealStep", () => {
  it.each([
    [0, 1],
    [60, 1],
    [61, 2],
    [600, 10],
  ])("reveals %i words in steps of %i", (words, step) => {
    expect(revealStep(words)).toBe(step);
  });
});

describe("limitBlocks", () => {
  const blocks = parseReply("Uno **dos tres**\n\n- cuatro\n- cinco\n\n| seis |\n| --- |\n| siete |\n| ocho |");

  it.each([0, 1, 3, 4, 6, 8])("shows exactly %i words", (limit) => {
    expect(countWords(limitBlocks(blocks, limit))).toBe(limit);
  });

  it("leaves out what has not started and keeps everything at the end", () => {
    expect(limitBlocks(blocks, 4).map((block) => block.kind)).toEqual(["paragraph", "list"]);
    expect(limitBlocks(blocks, 100)).toEqual(blocks);
  });
});

describe("conversationTitle", () => {
  it("flattens spaces and cuts long questions", () => {
    expect(conversationTitle("  Hola\n\n mundo ")).toBe("Hola mundo");
    expect(conversationTitle("a".repeat(120))).toHaveLength(80);
  });
});

describe("chatReducer", () => {
  const run = (...actions: ChatAction[]) => actions.reduce(chatReducer, emptyChatState);
  const asked = (conversationId: string, index: number): ChatAction => ({
    type: "asked",
    conversationId,
    message: { ...message(index), fresh: true },
    at: index,
  });
  const replied = (conversationId: string, index: number): ChatAction => ({
    type: "replied",
    conversationId,
    message: { ...message(index), fresh: true },
    sessionId: `session-${conversationId}`,
    at: index,
  });

  it("creates a conversation with the first question and keeps the latest on top", () => {
    const state = run(asked("a", 0), asked("b", 2));

    expect(state.activeId).toBe("b");
    expect(state.conversations.map((conversation) => conversation.id)).toEqual(["b", "a"]);
    expect(state.conversations[0]).toMatchObject({ title: "mensaje 2", pending: true, failure: null, sessionId: null });
  });

  it("puts an answer in its own conversation without changing the open one", () => {
    const state = run(asked("a", 0), asked("b", 2), replied("a", 3));

    expect(state.activeId).toBe("b");
    expect(state.conversations.map((conversation) => conversation.id)).toEqual(["a", "b"]);
    expect(state.conversations[0]).toMatchObject({ pending: false, sessionId: "session-a" });
    expect(state.conversations[0].messages).toHaveLength(2);
    expect(state.conversations[1].pending).toBe(true);
  });

  it("keeps the title and session on follow-ups and stops animating old messages", () => {
    const state = run(asked("a", 0), replied("a", 1), asked("a", 2));

    expect(state.conversations[0]).toMatchObject({ title: "mensaje 0", sessionId: "session-a" });
    expect(state.conversations[0].messages.map((entry) => entry.fresh)).toEqual([false, false, true]);
  });

  it("records a failure and clears it on retry", () => {
    const failed = run(asked("a", 0), { type: "failed", conversationId: "a", failure: "offline" });

    expect(failed.conversations[0]).toMatchObject({ pending: false, failure: "offline" });
    expect(chatReducer(failed, { type: "retried", conversationId: "a" }).conversations[0]).toMatchObject({
      pending: true,
      failure: null,
    });
  });

  it("switches between conversations and a new one", () => {
    const state = run(asked("a", 0), asked("b", 2));

    expect(chatReducer(state, { type: "selected", conversationId: "a" }).activeId).toBe("a");
    expect(chatReducer(state, { type: "selected", conversationId: null }).activeId).toBeNull();
    expect(chatReducer(state, { type: "selected", conversationId: "z" }).activeId).toBeNull();
  });

  it("removes a conversation and leaves a new one open only if it was the open one", () => {
    const state = run(asked("a", 0), asked("b", 2));

    expect(chatReducer(state, { type: "removed", conversationId: "a" }).activeId).toBe("b");
    expect(chatReducer(state, { type: "removed", conversationId: "b" })).toMatchObject({ activeId: null });
    expect(chatReducer(state, { type: "removed", conversationId: "b" }).conversations).toHaveLength(1);
  });

  it("ignores an answer for a removed conversation", () => {
    const state = run(asked("a", 0), { type: "removed", conversationId: "a" }, replied("a", 1));

    expect(state.conversations).toEqual([]);
  });

  it("marks one message as shown and empties everything", () => {
    const state = run(asked("a", 0), { type: "shown", messageId: "0" });

    expect(state.conversations[0].messages[0].fresh).toBe(false);
    expect(chatReducer(state, { type: "cleared" })).toEqual(emptyChatState);
  });
});
