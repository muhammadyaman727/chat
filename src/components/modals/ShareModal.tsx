import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileText, Share2 } from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { exportConversationAsMarkdown, exportConversationsAsJson } from '../../services/persistence';
import { formatShortDate } from '../../utils/dateGroups';
import { Modal } from '../common/Modal';

export function ShareModal() {
  const { activeModal, shareChatId, closeModal, conversations, showToast } = useBot();
  const [copiedMode, setCopiedMode] = useState<'text' | 'markdown' | null>(null);

  const isOpen = activeModal === 'share' && shareChatId !== null;
  const chat = useMemo(
    () => conversations.find((c) => c.id === shareChatId) ?? null,
    [conversations, shareChatId]
  );

  if (!isOpen || !chat) return null;

  const buildPlainText = () => {
    const header = `${chat.title}\nDate: ${formatShortDate(chat.createdAt)}\n`;
    const body = chat.messages
      .map((m) => `${m.role === 'user' ? 'You' : 'CHAT'}:\n${m.content}`)
      .join('\n\n---\n\n');
    return `${header}\n${body}`;
  };

  const buildMarkdown = () => {
    const header = `# ${chat.title}\n\n*Created ${formatShortDate(chat.createdAt)}*\n`;
    const body = chat.messages
      .map((m) => `## ${m.role === 'user' ? 'You' : 'CHAT'}\n\n${m.content}`)
      .join('\n\n');
    return `${header}\n${body}`;
  };

  const copyContent = async (mode: 'text' | 'markdown') => {
    try {
      const text = mode === 'markdown' ? buildMarkdown() : buildPlainText();
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      showToast(mode === 'markdown' ? 'Markdown copied to clipboard' : 'Transcript copied to clipboard');
      setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      showToast('Could not access clipboard');
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: chat.title,
        text: buildPlainText(),
      });
    } catch {
      // User cancelled native share
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Share Conversation"
      subtitle="Copy or export this conversation transcript"
      maxWidthClass="max-w-lg"
    >
      <div className="p-5 space-y-5">
        {/* Conversation Summary */}
        <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-sm font-semibold text-neutral-950 dark:text-white leading-snug">
              {chat.title}
            </h3>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0 tabular-nums">
              {chat.messages.length} messages
            </span>
          </div>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-3 leading-relaxed">
            {chat.messages[0]?.content || 'No messages in this conversation yet.'}
          </p>
        </div>

        {/* Copy Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => void copyContent('text')}
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors"
          >
            <span className="flex items-center gap-2.5">
              {copiedMode === 'text' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedMode === 'text' ? 'Transcript Copied' : 'Copy Full Transcript'}</span>
            </span>
            <span className="text-xs text-sky-100">Plain text</span>
          </button>

          <button
            type="button"
            onClick={() => void copyContent('markdown')}
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-950 dark:text-white text-sm font-medium transition-colors"
          >
            <span className="flex items-center gap-2.5">
              {copiedMode === 'markdown' ? (
                <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              ) : (
                <FileText className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
              )}
              <span>{copiedMode === 'markdown' ? 'Markdown Copied' : 'Copy as Markdown'}</span>
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">.md</span>
          </button>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-950 dark:text-white text-sm font-medium transition-colors"
            >
              <Share2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Share via Device</span>
            </button>
          )}
        </div>

        {/* File Downloads */}
        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800">
          <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2.5">
            Download File
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                exportConversationAsMarkdown(chat);
                showToast('Markdown file downloaded');
              }}
              className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .md</span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportConversationsAsJson([chat]);
                showToast('JSON file downloaded');
              }}
              className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-900 dark:text-neutral-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .json</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
