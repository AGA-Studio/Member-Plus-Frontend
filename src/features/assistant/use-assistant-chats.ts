import { useCallback, useEffect, useReducer, useRef } from "react";
import { signedOutEvent } from "@/features/auth/auth-client";
import {
  buildHistory,
  chatReducer,
  emptyChatState,
  type AssistantMessage,
  type AssistantRole,
} from "@/lib/assistant";
import { sendToAssistant } from "./assistant-client";

export function useAssistantChats() {
  const [state, dispatch] = useReducer(chatReducer, emptyChatState);
  const controllersRef = useRef(new Map<string, AbortController>());
  const countRef = useRef(0);
  const active = state.conversations.find((conversation) => conversation.id === state.activeId) ?? null;

  const clear = useCallback(() => {
    const controllers = controllersRef.current;
    controllers.forEach((controller) => controller.abort());
    controllers.clear();
    dispatch({ type: "cleared" });
  }, []);

  useEffect(() => {
    const controllers = controllersRef.current;

    return () => controllers.forEach((controller) => controller.abort());
  }, []);

  useEffect(() => {
    window.addEventListener(signedOutEvent, clear);

    return () => window.removeEventListener(signedOutEvent, clear);
  }, [clear]);

  function nextId(prefix: string): string {
    countRef.current += 1;

    return `${prefix}-${countRef.current}`;
  }

  function createMessage(role: AssistantRole, content: string): AssistantMessage {
    return { id: nextId("message"), role, content, fresh: true };
  }

  async function request(conversationId: string, history: AssistantMessage[], sessionId: string | null) {
    const controller = new AbortController();
    controllersRef.current.set(conversationId, controller);

    const outcome = await sendToAssistant(buildHistory(history), sessionId, controller.signal);
    if (controllersRef.current.get(conversationId) !== controller) return;

    controllersRef.current.delete(conversationId);
    if (!outcome.ok) {
      dispatch({ type: "failed", conversationId, failure: outcome.failure });
      return;
    }
    const message = createMessage("assistant", outcome.reply);
    dispatch({ type: "replied", conversationId, message, sessionId: outcome.sessionId, at: Date.now() });
  }

  function send(text: string): boolean {
    const content = text.trim();
    if (!content) return false;
    const conversationId = active?.id ?? nextId("conversation");
    if (controllersRef.current.has(conversationId)) return false;

    const message = createMessage("user", content);
    dispatch({ type: "asked", conversationId, message, at: Date.now() });
    void request(conversationId, [...(active?.messages ?? []), message], active?.sessionId ?? null);

    return true;
  }

  function retry() {
    if (!active || controllersRef.current.has(active.id) || active.messages.at(-1)?.role !== "user") return;

    dispatch({ type: "retried", conversationId: active.id });
    void request(active.id, active.messages, active.sessionId);
  }

  function abort(conversationId: string): boolean {
    const controller = controllersRef.current.get(conversationId);
    controller?.abort();

    return controllersRef.current.delete(conversationId);
  }

  function stop() {
    if (active && abort(active.id)) {
      dispatch({ type: "failed", conversationId: active.id, failure: "stopped" });
    }
  }

  function startNew() {
    dispatch({ type: "selected", conversationId: null });
  }

  function select(conversationId: string) {
    dispatch({ type: "selected", conversationId });
  }

  function remove(conversationId: string) {
    abort(conversationId);
    dispatch({ type: "removed", conversationId });
  }

  const markShown = useCallback((messageId: string) => dispatch({ type: "shown", messageId }), []);

  return {
    conversations: state.conversations,
    activeId: state.activeId,
    title: active?.title ?? null,
    messages: active?.messages ?? [],
    pending: active?.pending ?? false,
    failure: active?.failure ?? null,
    sessionExpired: state.conversations.some((conversation) => conversation.failure === "sessionExpired"),
    send,
    retry,
    stop,
    startNew,
    select,
    remove,
    clear,
    markShown,
  };
}

export type AssistantChat = ReturnType<typeof useAssistantChats>;
