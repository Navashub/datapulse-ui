import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { DocumentInfo } from '../api/types';
import { usePersistentState } from './usePersistentState';

/** The document library plus which documents the chat is focused on. */
export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = usePersistentState<string[]>('datapulse.selection', []);

  const refresh = useCallback(async () => {
    try {
      const docs = await api.listDocuments();
      setDocuments(docs);
      setError(null);
      // Forget selections for documents that no longer exist
      const ids = new Set(docs.map((d) => d.id));
      setSelectedIds((prev) => prev.filter((id) => ids.has(id)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoaded(true);
    }
  }, [setSelectedIds]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const remove = useCallback(
    async (id: string) => {
      await api.deleteDocument(id);
      setDocuments((docs) => docs.filter((d) => d.id !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
    },
    [setSelectedIds],
  );

  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedDocuments = useMemo(
    () => documents.filter((d) => selected.has(d.id)),
    [documents, selected],
  );

  const toggle = useCallback(
    (id: string) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    [setSelectedIds],
  );
  const select = useCallback(
    (id: string) => setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id])),
    [setSelectedIds],
  );
  const selectOnly = useCallback((id: string) => setSelectedIds([id]), [setSelectedIds]);
  const selectAll = useCallback(() => setSelectedIds(documents.map((d) => d.id)), [documents, setSelectedIds]);
  const clearSelection = useCallback(() => setSelectedIds([]), [setSelectedIds]);

  return {
    documents,
    loaded,
    error,
    refresh,
    remove,
    selected,
    selectedDocuments,
    toggle,
    select,
    selectOnly,
    selectAll,
    clearSelection,
  };
}

export type DocumentsState = ReturnType<typeof useDocuments>;
