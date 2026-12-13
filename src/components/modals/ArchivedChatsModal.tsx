import React, { useState } from 'react';
import { ArchiveRestore, Download, MessageSquare, Trash2 } from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { exportConversationAsMarkdown } from '../../services/persistence';
import { formatShortDate } from '../../utils/dateGroups';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Modal } from '../common/Modal';

export function ArchivedChatsModal() {
  const {
    activeModal,
    closeModal,
    archivedConversations,
    toggleArchiveChat,
    selectChat,
    deleteChat,
  } = useBot();

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const isOpen = activeModal === 'archived';

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={closeModal}
        title="Archived Chats"
        subtitle="Restore archived conversations to your sidebar or export them"
        maxWidthClass="max-w-xl"
      >
        <div className="p-4 sm:p-5">
          {archivedConversations.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                No archived conversations
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-xs mx-auto leading-relaxed">
                Archive conversations from the three-dot menu in the sidebar to keep your workspace organized.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {archivedConversations.map((conv) => (
                <div
                  key={conv.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      selectChat(conv.id);
                      closeModal();
                    }}
                    className="flex-1 min-w-0 flex items-start gap-3 text-left group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0 mt-0.5 text-neutral-600 dark:text-neutral-400">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-950 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 truncate transition-colors">
                        {conv.title}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                        {conv.messages.length} messages · {formatShortDate(conv.updatedAt)}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleArchiveChat(conv.id)}
                      aria-label={`Restore ${conv.title}`}
                      title="Restore to sidebar"
                      className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-neutral-600 hover:text-white hover:bg-sky-500 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-sky-500 transition-colors"
                    >
                      <ArchiveRestore className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => exportConversationAsMarkdown(conv)}
                      aria-label={`Export ${conv.title}`}
                      title="Export Markdown"
                      className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(conv.id)}
                      aria-label={`Delete ${conv.title}`}
                      title="Delete permanently"
                      className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-neutral-500 hover:text-red-600 hover:bg-red-50 dark:text-neutral-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) deleteChat(deleteTargetId);
        }}
        title="Delete archived conversation?"
        description="This archived conversation will be permanently removed."
        confirmLabel="Delete"
      />
    </>
  );
}
