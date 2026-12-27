import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentInfo } from './api/types';
import { Sidebar } from './components/layout/Sidebar';
import { UploadDropzone } from './components/upload/UploadDropzone';
import { UploadList } from './components/upload/UploadList';
import { DocumentList } from './components/documents/DocumentList';
import { ScopeBar } from './components/chat/ScopeBar';
import { Welcome } from './components/chat/Welcome';
import { AssistantMessage, ErrorMessage, Thinking, UserMessage } from './components/chat/Messages';
import { Composer, type ComposerHandle } from './components/chat/Composer';
import { SourcePanel } from './components/chat/SourcePanel';
import { EvidencePanel } from './components/chat/EvidencePanel';
import { InsightsPanel, type InsightsTab } from './components/insights/InsightsPanel';
import { useToast } from './components/ui/Toasts';
import { useApiStatus } from './hooks/useApiStatus';
import { useDocuments } from './hooks/useDocuments';
import { useUploads } from './hooks/useUploads';
import { useChat, type AssistantChatMessage } from './hooks/useChat';
import { useMediaQuery } from './hooks/useMediaQuery';
import styles from './App.module.css';

/** Which answer's sources are on show, and which one of them is open (if any). */
interface OpenSource {
  answerId: string;
  index: number | null;
}

export default function App() {
  const notify = useToast();
  const { status, check } = useApiStatus();
  const docs = useDocuments();
  const chat = useChat();

  const composer = useRef<ComposerHandle>(null);
  const messagesEnd = useRef<HTMLDivElement>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openSource, setOpenSource] = useState<OpenSource | null>(null);
  const [evidenceHidden, setEvidenceHidden] = useState(false);
  const wide = useMediaQuery('(min-width: 1180px)');
  const [insights, setInsights] = useState<InsightsTab | null>(null);
  const closeInsights = useCallback(() => setInsights(null), []);

  const { refresh, select } = docs;
  const onUploadReady = useCallback(
    (documentId: string, filename: string) => {
      void refresh();
      select(documentId); // new uploads join the chat straight away
      notify(`${filename} is ready to chat with`);
    },
    [refresh, select, notify],
  );
  const uploads = useUploads(onUploadReady);

  // Reload the library once the server wakes up after a failed first load
  useEffect(() => {
    if (status === 'online' && docs.error) void refresh();
  }, [status, docs.error, refresh]);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chat.messages.length, chat.pending]);

  // While an answer streams, follow it, unless the reader has scrolled up to read
  const lastAnswer = chat.messages.at(-1);
  const streamedLength = lastAnswer?.role === 'assistant' ? lastAnswer.response.answer.length : 0;
  useEffect(() => {
    if (chat.phase !== 'streaming') return;
    const end = messagesEnd.current;
    const scroller = end?.closest<HTMLElement>(`.${styles.messages}`);
    if (!end || !scroller) return;
    const nearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 160;
    if (nearBottom) end.scrollIntoView({ block: 'end' });
  }, [streamedLength, chat.phase]);

  const scopeLabel =
    docs.selectedDocuments.length === 0
      ? 'All documents'
      : docs.selectedDocuments.length === 1
        ? docs.selectedDocuments[0].filename
        : `${docs.selectedDocuments.length} documents`;

  const ask = (question: string) => {
    setOpenSource(null); // the sources panel follows the newest answer
    void chat.ask(
      question,
      docs.selectedDocuments.map((d) => d.id),
      scopeLabel,
    );
  };

  const deleteDocument = async (doc: DocumentInfo) => {
    try {
      await docs.remove(doc.id);
      notify(`Deleted ${doc.filename}`);
    } catch (e) {
      notify(`Could not delete: ${(e as Error).message}`, 'error');
    }
  };

  // Sources on show: the answer that was clicked, otherwise the newest one
  const answers = chat.messages.filter(
    (m): m is AssistantChatMessage => m.role === 'assistant' && m.response.sources.length > 0,
  );
  const shown = answers.find((m) => m.id === openSource?.answerId) ?? answers.at(-1);
  const openIndex = shown && shown.id === openSource?.answerId ? openSource.index : null;
  const docked = wide && !evidenceHidden && shown !== undefined;

  const showSource = (answerId: string, index: number | null) => {
    setOpenSource({ answerId, index });
    setEvidenceHidden(false);
  };
  const focusDocument = (id: string) => {
    docs.selectOnly(id);
    notify('Now chatting with that document only');
  };

  const openFilePicker = () => document.querySelector<HTMLInputElement>('[data-testid="file-input"]')?.click();

  return (
    <div
      className={`${styles.app} ${docked ? styles.withEvidence : ''} ${sidebarOpen ? styles.drawerOpen : ''}`}
      onKeyDown={(e) => e.key === 'Escape' && setSidebarOpen(false)}
    >
      <div className={styles.drawer}>
        <Sidebar status={status} onRetry={() => void check()} onClose={() => setSidebarOpen(false)}>
          <section className={styles.uploadSection} aria-label="Add documents">
            <UploadDropzone onFiles={(files) => void uploads.addFiles(files)} />
            <UploadList uploads={uploads.uploads} onDismiss={uploads.dismiss} onClearFinished={uploads.clearFinished} />
          </section>
          <DocumentList
            documents={docs.documents}
            loaded={docs.loaded}
            error={docs.error}
            selected={docs.selected}
            onToggle={docs.toggle}
            onSelectAll={docs.selectAll}
            onClear={docs.clearSelection}
            onDelete={deleteDocument}
            onRetry={() => void refresh()}
          />
        </Sidebar>
      </div>
      <div className={styles.backdrop} onClick={() => setSidebarOpen(false)} />

      <main className={styles.chat}>
        <ScopeBar
          selected={docs.selectedDocuments}
          total={docs.documents.length}
          status={status}
          onRetryStatus={() => void check()}
          onOpenLibrary={() => setSidebarOpen(true)}
          onOpenInsights={() => setInsights('usage')}
          onRemove={docs.toggle}
          onNewChat={chat.reset}
          onShowHistory={() => setInsights('history')}
          canReset={chat.messages.length > 0}
        />

        <div className={styles.messages}>
          {chat.messages.length === 0 && !chat.pending ? (
            <Welcome
              loaded={docs.loaded}
              total={docs.documents.length}
              selected={docs.selectedDocuments}
              onAsk={ask}
              onUpload={openFilePicker}
            />
          ) : (
            <div className={styles.thread}>
              {chat.messages.map((m) =>
                m.role === 'user' ? (
                  <UserMessage key={m.id} text={m.text} scope={m.scope} />
                ) : m.role === 'assistant' ? (
                  <AssistantMessage
                    key={m.id}
                    response={m.response}
                    streaming={m.streaming && chat.phase === 'streaming'}
                    stopped={m.stopped}
                    activeSource={docked && shown.id === m.id ? openIndex : null}
                    onOpenSource={(index) => showSource(m.id, index)}
                    onShowSources={wide ? () => showSource(m.id, null) : undefined}
                  />
                ) : (
                  <ErrorMessage
                    key={m.id}
                    title={m.title}
                    hint={m.hint}
                    onRetry={m.retryQuestion ? () => ask(m.retryQuestion!) : undefined}
                  />
                ),
              )}
              {chat.phase === 'searching' && <Thinking />}
              <div ref={messagesEnd} />
            </div>
          )}
        </div>

        <Composer
          ref={composer}
          disabled={chat.pending}
          onSubmit={ask}
          onStop={chat.stop}
          placeholder={
            docs.selectedDocuments.length === 1
              ? `Ask about ${docs.selectedDocuments[0].filename}…`
              : 'Ask a question about your documents…'
          }
        />
      </main>

      {docked && (
        <EvidencePanel
          key={shown.id}
          response={shown.response}
          streaming={shown.streaming && chat.phase === 'streaming'}
          openIndex={openIndex}
          onOpen={(index) => showSource(shown.id, index)}
          onClose={() => setEvidenceHidden(true)}
          onFocusDocument={focusDocument}
        />
      )}

      {insights && (
        <InsightsPanel
          initialTab={insights}
          onClose={closeInsights}
          onOpenAnswer={(item) => {
            setOpenSource(null);
            chat.showPast(item);
            closeInsights();
          }}
        />
      )}

      {!wide && shown && openIndex !== null && (
        <SourcePanel
          source={shown.response.sources[openIndex]}
          index={openIndex}
          onClose={() => setOpenSource(null)}
          onFocusDocument={focusDocument}
        />
      )}
    </div>
  );
}
