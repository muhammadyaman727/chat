import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Download,
  Lock,
  Menu,
  Moon,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Share2,
  SquarePen,
  Sun,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { exportConversationAsMarkdown } from '../../services/persistence';
import { BotLogo } from '../common/BotLogo';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Modal } from '../common/Modal';

export function ChatHeader() {
  const {
    setMobileDrawerOpen,
    createNewChat,
    resolvedTheme,
    updateSettings,
    activeChat,
    togglePinChat,
    toggleLockChat,
    toggleArchiveChat,
    renameChat,
    deleteChat,
    openShareModal,
    showToast,
  } = useBot();

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');

  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [moreMenuOpen]);

  const toggleQuickTheme = () => {
    updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat) return;
    if (renameDraft.trim()) {
      renameChat(activeChat.id, renameDraft.trim());
    }
    setRenameModalOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-30 h-13 sm:h-14 px-3 sm:px-5 flex items-center justify-between gap-2 bg-transparent dark:bg-[#212121]/85 dark:backdrop-blur-md shrink-0">
        {/* Left: Menu / Expand + Model Selector */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open navigation menu"
            className="md:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Animated Bluish CHAT Header Box */}
          <motion.button
            type="button"
            onClick={createNewChat}
            aria-label="CHAT Home"
            title="CHAT"
            initial={{ opacity: 0, y: -4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            whileHover={{ scale: 1.04, y: -0.5 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="relative group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-sky-500 via-blue-500 to-sky-400 text-white shadow-[0_2px_10px_rgba(14,165,233,0.24)] overflow-hidden shrink-0 whitespace-nowrap"
          >
            {/* Breathing bluish glow */}
            <motion.span
              aria-hidden="true"
              animate={{ opacity: [0.25, 0.55, 0.25], scale: [0.98, 1.02, 0.98] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-0 rounded-lg bg-sky-300/20"
            />
            {/* Smooth diagonal shimmer sweep */}
            <motion.span
              aria-hidden="true"
              animate={{ x: ['-140%', '240%'] }}
              transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 2.8, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
            />
            <motion.span
              animate={{ rotate: [0, -5, 5, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, repeatDelay: 2.2, ease: 'easeInOut' }}
              className="relative z-10 inline-flex items-center justify-center shrink-0"
            >
              <BotLogo size={17} showWordmark={false} />
            </motion.span>
            <span className="relative z-10 font-display text-[13px] font-bold tracking-wide text-white">
              CHAT
            </span>
          </motion.button>
        </div>

        {/* Center / Conversation Title & Status Indicators on Desktop */}
        {activeChat && (
          <div className="hidden lg:flex items-center justify-center gap-1.5 min-w-0 max-w-sm">
            {activeChat.isPinned && (
              <Pin
                className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0"
                aria-label="Pinned conversation"
              />
            )}
            {activeChat.isLocked && (
              <Lock
                className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                aria-label="Locked conversation"
              />
            )}
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 truncate">
              {activeChat.title}
            </p>
          </div>
        )}

        {/* Right: Quick Share / More Options + Theme Switch + New Chat */}
        <div className="flex items-center gap-1 shrink-0">
          {activeChat && (
            <>
              <button
                type="button"
                onClick={() => openShareModal(activeChat.id)}
                aria-label="Share conversation"
                title="Share"
                className="hidden sm:inline-flex min-w-[36px] min-h-[36px] items-center justify-center rounded-lg text-neutral-600 hover:text-neutral-950 hover:bg-white/55 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors active:scale-95"
              >
                <Share2 className="w-4 h-4" />
              </button>

              <div ref={moreMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  aria-label="More conversation options"
                  aria-expanded={moreMenuOpen}
                  title="More options"
                  className="min-w-[38px] min-h-[38px] md:min-w-[36px] md:min-h-[36px] inline-flex items-center justify-center rounded-lg text-neutral-600 hover:text-neutral-950 hover:bg-white/55 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors active:scale-95"
                >
                  <MoreHorizontal className="w-[17px] h-[17px]" />
                </button>

                <AnimatePresence>
                  {moreMenuOpen && (
                    <motion.div
                      role="menu"
                      aria-label="Conversation options"
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute right-0 top-full mt-1.5 w-52 py-1.5 rounded-2xl bg-white dark:bg-[#2A2A2A] border border-neutral-200 dark:border-neutral-700 shadow-xl z-40 origin-top-right"
                    >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        openShareModal(activeChat.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                    >
                      <Share2 className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                      <span>Share</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        togglePinChat(activeChat.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                    >
                      {activeChat.isPinned ? (
                        <>
                          <PinOff className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                          <span>Unpin</span>
                        </>
                      ) : (
                        <>
                          <Pin className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                          <span>Pin</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        toggleLockChat(activeChat.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                    >
                      {activeChat.isLocked ? (
                        <>
                          <Unlock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                          <span>Unlock</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                          <span>Lock</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        if (activeChat.isLocked) {
                          showToast('Conversation is locked. Unlock it to rename.');
                          return;
                        }
                        setRenameDraft(activeChat.title);
                        setRenameModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                    >
                      <Pencil className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                      <span>Rename</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        toggleArchiveChat(activeChat.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                    >
                      <Archive className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                      <span>Archive</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        exportConversationAsMarkdown(activeChat);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                    >
                      <Download className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                      <span>Export Markdown</span>
                    </button>

                    <div className="my-1 border-t border-neutral-200 dark:border-neutral-700" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        if (activeChat.isLocked) {
                          showToast('Conversation is locked. Unlock it before deleting.');
                          return;
                        }
                        setConfirmDeleteOpen(true);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm text-left ${
                        activeChat.isLocked
                          ? 'text-neutral-400 dark:text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Trash2 className="w-4 h-4" />
                        <span>Delete</span>
                      </span>
                      {activeChat.isLocked && <span className="text-[11px]">Locked</span>}
                    </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}

          <motion.button
            type="button"
            onClick={toggleQuickTheme}
            whileHover={{ scale: 1.06, rotate: 8 }}
            whileTap={{ scale: 0.9, rotate: -12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="min-w-[38px] min-h-[38px] md:min-w-[36px] md:min-h-[36px] inline-flex items-center justify-center rounded-lg text-neutral-600 hover:text-neutral-950 hover:bg-white/55 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={resolvedTheme}
                initial={{ opacity: 0, rotate: -90, scale: 0.55 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 90, scale: 0.55 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="inline-flex items-center justify-center"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-[17px] h-[17px]" />
                ) : (
                  <Moon className="w-[17px] h-[17px]" />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          <motion.button
            type="button"
            onClick={createNewChat}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 440, damping: 24 }}
            aria-label="New Chat"
            title="New Chat"
            className="group/new relative min-h-[36px] min-w-[36px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[13px] font-medium overflow-hidden transition-colors whitespace-nowrap"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-1/2 -translate-x-[180%] group-hover/new:translate-x-[280%] -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out"
            />
            <SquarePen className="relative z-10 w-3.5 h-3.5 shrink-0 group-hover/new:-rotate-6 transition-transform duration-200" />
            <span className="relative z-10 hidden sm:inline">New Chat</span>
          </motion.button>
        </div>
      </header>

      {/* Rename Modal */}
      <Modal
        isOpen={renameModalOpen}
        onClose={() => setRenameModalOpen(false)}
        title="Rename Conversation"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRenameSubmit} className="p-5 space-y-4">
          <input
            type="text"
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            autoFocus
            aria-label="Conversation title"
            className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRenameModalOpen(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          if (activeChat) deleteChat(activeChat.id);
        }}
        title="Delete conversation?"
        description="This conversation and all of its messages will be permanently removed from your history."
        confirmLabel="Delete"
      />
    </>
  );
}
