import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentInfo, SourceChunk } from './api/types';
import { TopBar } from './components/layout/TopBar';
import { UploadDropzone } from './components/upload/UploadDropzone';
import { UploadList } from './components/upload/UploadList';
import { DocumentList } from './components/documents/DocumentList';
import { ScopeBar } from './components/chat/ScopeBar';
import { Welcome } from './components/chat/Welcome';
import { AssistantMessage, ErrorMessage, Thinking, UserMessage } from './components/chat/Messages';
import { Composer, type ComposerHandle } from './components/chat/Composer';
import { SourcePanel } from './components/chat/SourcePanel';
import { useToast } from './components/ui/Toasts';
import { useApiStatus } from './hooks/useApiStatus';
import { useDocuments } from './hooks/useDocuments';
import { useUploads } from './hooks/useUploads';
import { useChat } from './hooks/useChat';
import styles from './App.module.css';

export default function App() {
  const notify = useToast();
  const { status, check } = useApiStatus();
  const docs = useDocuments();
  const chat = useChat();

  const composer = useRef<ComposerHandle>(null);
  const messagesEnd = useRef<HTMLDivElement>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openSource, setOpenSource] = useState<{ source: SourceChunk; index: number } | null>(null);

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

  const scopeLabel =
    docs.selectedDocuments.length === 0
      ? 'All documents'
      : docs.selectedDocuments.length === 1
        ? docs.selectedDocuments[0].filename
        : `${docs.selectedDocuments.length} documents`;

  const ask = (question: string) => {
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

  const openFilePicker = () => document.querySelector<HTMLInputElement>('[data-testid="file-input"]')?.click();

  return (
    <div className={`${styles.app} ${sidebarOpen ? styles.drawerOpen : ''}`}>
      <TopBar status={status} onRetry={() => void check()} onToggleSidebar={() => setSidebarOpen((o) => !o)} />

      <div className={styles.main}>
        <aside className={styles.sidebar} aria-label="Documents">
          <section className={styles.uploadSection}>
            <h2 className={styles.sectionLabel}>Add documents</h2>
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
        </aside>
        <div className={styles.backdrop} onClick={() => setSidebarOpen(false)} />

        <main className={styles.chat}>
          <ScopeBar
            selected={docs.selectedDocuments}
            total={docs.documents.length}
            onRemove={docs.toggle}
            onNewChat={chat.reset}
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
                      onOpenSource={(source, index) => setOpenSource({ source, index })}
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
                {chat.pending && <Thinking />}
                <div ref={messagesEnd} />
              </div>
            )}
          </div>

          <Composer
            ref={composer}
            disabled={chat.pending}
            onSubmit={ask}
            placeholder={
              docs.selectedDocuments.length === 1
                ? `Ask about ${docs.selectedDocuments[0].filename}…`
                : 'Ask a question about your documents…'
            }
          />
        </main>
      </div>

      {openSource && (
        <SourcePanel
          source={openSource.source}
          index={openSource.index}
          onClose={() => setOpenSource(null)}
          onFocusDocument={(id) => {
            docs.selectOnly(id);
            notify('Now chatting with that document only');
          }}
        />
      )}
    </div>
  );
}
