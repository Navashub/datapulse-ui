import { useCallback, useRef, useState } from 'react';
import { ApiError, queryStream } from '../api/client';
import type { QueryHistoryItem, QueryResponse } from '../api/types';
import { usePersistentState } from './usePersistentState';

export type AssistantChatMessage = {
  id: string;
  role: 'assistant';
  response: QueryResponse;
  streaming?: boolean;
  stopped?: boolean;
};

export type ChatMessage =
  | { id: string; role: 'user'; text: string; scope: string }
  | AssistantChatMessage
  | { id: string; role: 'error'; title: string; hint: string; retryQuestion?: string };

/**
 * idle      → nothing in flight
 * searching → question sent, waiting for the sources (retrieval)
 * streaming → sources shown, answer tokens arriving
 */
export type ChatPhase = 'idle' | 'searching' | 'streaming';

/** The conversation. Each question is answered independently by the RAG pipeline. */
export function useChat() {
  // sessionStorage: the conversation survives a reload but not a new tab
  const [messages, setMessages] = usePersistentState<ChatMessage[]>('datapulse.chat', [], sessionStorage);
  const [phase, setPhase] = useState<ChatPhase>('idle');
  const controller = useRef<AbortController | null>(null);

  const ask = useCallback(
    async (question: string, documentIds: string[], scope: string) => {
      const add = (m: ChatMessage) => setMessages((list) => [...list, m]);
      // One id for the answer from its first token to the end, so React keeps
      // the same component (and its open/closed sources state) throughout.
      const answerId = crypto.randomUUID();
      const updateAnswer = (update: (m: AssistantChatMessage) => AssistantChatMessage) =>
        setMessages((list) => list.map((m) => (m.id === answerId && m.role === 'assistant' ? update(m) : m)));

      add({ id: crypto.randomUUID(), role: 'user', text: question, scope });
      const abort = new AbortController();
      controller.current = abort;
      setPhase('searching');

      try {
        const response = await queryStream(
          {
            question,
            top_k: 4,
            ...(documentIds.length ? { document_ids: documentIds } : {}),
          },
          {
            signal: abort.signal,
            onSources: (sources, reranked) => {
              add({
                id: answerId,
                role: 'assistant',
                streaming: true,
                response: {
                  query_id: answerId,
                  question,
                  answer: '',
                  sources,
                  chunks_retrieved: sources.length,
                  response_time_seconds: 0,
                  model_used: '',
                  reranking_applied: reranked,
                },
              });
              setPhase('streaming');
            },
            onToken: (_token, answerSoFar) =>
              updateAnswer((m) => ({ ...m, response: { ...m.response, answer: answerSoFar } })),
          },
        );
        const done: ChatMessage = { id: answerId, role: 'assistant', response };
        setMessages((list) =>
          list.some((m) => m.id === answerId) ? list.map((m) => (m.id === answerId ? done : m)) : [...list, done],
        );
      } catch (e) {
        if ((e as Error).name === 'AbortError') {
          // Stopped on purpose: keep whatever was written so far
          updateAnswer((m) => ({ ...m, streaming: false, stopped: true }));
          return;
        }
        // A half-written answer is misleading: replace it with the error
        setMessages((list) => list.filter((m) => m.id !== answerId));
        const err = e as ApiError;
        if (err.status === 404) {
          add({
            id: crypto.randomUUID(),
            role: 'error',
            title: 'No matching content found.',
            hint: documentIds.length
              ? 'Nothing relevant in the selected documents. Try other documents, or clear the selection to search everything.'
              : 'Upload a document first, then ask again.',
          });
        } else if (err.kind === 'network' || err.kind === 'timeout') {
          add({
            id: crypto.randomUUID(),
            role: 'error',
            title: err.kind === 'timeout' ? 'That took too long.' : 'Could not reach the server.',
            hint: 'The server sleeps when idle and can take a few seconds to wake up.',
            retryQuestion: question,
          });
        } else {
          add({
            id: crypto.randomUUID(),
            role: 'error',
            title: 'Something went wrong answering that.',
            hint: err.message,
            retryQuestion: question,
          });
        }
      } finally {
        if (controller.current === abort) controller.current = null;
        setPhase('idle');
      }
    },
    [setMessages],
  );

  /** Bring a past question and its answer back into the conversation. */
  const showPast = useCallback(
    (item: QueryHistoryItem) =>
      setMessages((list) => [
        ...list,
        { id: crypto.randomUUID(), role: 'user', text: item.question, scope: 'From your history' },
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          response: {
            query_id: item.query_id,
            question: item.question,
            answer: item.answer,
            sources: item.sources,
            chunks_retrieved: item.chunks_retrieved,
            response_time_seconds: item.response_time_seconds ?? 0,
            model_used: item.model_used ?? '',
            reranking_applied: item.reranking_applied ?? false,
          },
        },
      ]),
    [setMessages],
  );

  /** Stop the answer being written; the text so far is kept. */
  const stop = useCallback(() => controller.current?.abort(), []);

  const reset = useCallback(() => {
    controller.current?.abort();
    setMessages([]);
  }, [setMessages]);

  return { messages, phase, pending: phase !== 'idle', ask, stop, reset, showPast };
}
