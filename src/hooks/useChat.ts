import { useCallback, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { QueryResponse } from '../api/types';
import { usePersistentState } from './usePersistentState';

export type ChatMessage =
  | { id: string; role: 'user'; text: string; scope: string }
  | { id: string; role: 'assistant'; response: QueryResponse }
  | { id: string; role: 'error'; title: string; hint: string; retryQuestion?: string };

/** The conversation. Each question is answered independently by the RAG pipeline. */
export function useChat() {
  // sessionStorage: the conversation survives a reload but not a new tab
  const [messages, setMessages] = usePersistentState<ChatMessage[]>('datapulse.chat', [], sessionStorage);
  const [pending, setPending] = useState(false);

  const ask = useCallback(
    async (question: string, documentIds: string[], scope: string) => {
      const add = (m: ChatMessage) => setMessages((list) => [...list, m]);
      add({ id: crypto.randomUUID(), role: 'user', text: question, scope });
      setPending(true);
      try {
        const response = await api.query({
          question,
          top_k: 4,
          ...(documentIds.length ? { document_ids: documentIds } : {}),
        });
        add({ id: response.query_id, role: 'assistant', response });
      } catch (e) {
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
        setPending(false);
      }
    },
    [setMessages],
  );

  const reset = useCallback(() => setMessages([]), [setMessages]);

  return { messages, pending, ask, reset };
}
