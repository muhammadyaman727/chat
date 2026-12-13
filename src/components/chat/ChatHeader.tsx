import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Check,
  ChevronDown,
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
  Zap,
} from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { BOT_MODELS } from '../../data/suggestedPrompts';
import { exportConversationAsMarkdown } from '../../services/persistence';
import type { ReasoningDepth } from '../../types/chat';
import { BotLogo } from '../common/BotLogo';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Modal } from '../common/Modal';

const REASONING_OPTIONS: Array<{ id: ReasoningDepth; label: string; hint: string }> = [
  { id: 'low', label: 'Quick', hint: 'Fastest responses' },
  { id: 'balanced', label: 'Balanced', hint: 'Everyday reasoning' },
  { id: 'deep', label: 'Deep', hint: 'Thorough analysis' },
];

export function ChatHeader() {
  const {
    setMobileDrawerOpen,
    selectedModel,
    setSelectedModel,
    selectedReasoningDepth,
    setSelectedReasoningDepth,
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

  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');

  const menuRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!modelMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [modelMenuOpen]);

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

  const currentModel = BOT_MODELS.find((m) => m.id === selectedModel) ?? BOT_MODELS[0];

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
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-5 flex items-center justify-between gap-3 bg-transparent dark:bg-[#212121]/85 dark:backdrop-blur-md shrink-0">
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
            whileHover={{ scale: 1.05, y: -1 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="relative group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 via-blue-500 to-sky-400 text-white border border-sky-300/70 dark:border-sky-400/50 shadow-[0_4px_16px_rgba(14,165,233,0.35)] overflow-hidden shrink-0 whitespace-nowrap"
          >
            {/* Breathing bluish glow */}
            <motion.span
              aria-hidden="true"
              animate={{ opacity: [0.35, 0.75, 0.35], scale: [0.98, 1.03, 0.98] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-0 rounded-xl bg-sky-300/25"
            />
            {/* Smooth diagonal shimmer sweep */}
            <motion.span
              aria-hidden="true"
              animate={{ x: ['-140%', '240%'] }}
              transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent"
            />
            <motion.span
              animate={{ rotate: [0, -6, 6, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, repeatDelay: 2, ease: 'easeInOut' }}
              className="relative z-10 inline-flex items-center justify-center shrink-0"
            >
              <BotLogo size={18} showWordmark={false} />
            </motion.span>
            <span className="relative z-10 font-display text-sm font-bold tracking-wide text-white drop-shadow-xs">
              CHAT
            </span>
          </motion.button>

          {/* Model Selector Dropdown */}
          <div ref={menuRef} className="relative min-w-0">
            <motion.button
              type="button"
              onClick={() => setModelMenuOpen((prev) => !prev)}
              aria-expanded={modelMenuOpen}
              aria-haspopup="listbox"
              whileHover={{ scale: 1.03, y: -0.5 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold text-neutral-950 dark:text-white transition-all whitespace-nowrap ${
                modelMenuOpen
                  ? 'bg-white/80 dark:bg-neutral-800 shadow-[0_2px_12px_rgba(14,165,233,0.18)]'
                  : 'hover:bg-white/70 dark:hover:bg-neutral-800/90 hover:shadow-[0_2px_12px_rgba(14,165,233,0.14)]'
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={currentModel.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-flex items-center gap-1.5 min-w-0"
                >
                  {currentModel.id === 'gemini-3.5-flash-lite' && (
                    <Zap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 fill-current shrink-0" />
                  )}
                  <span className="truncate">{currentModel.shortName}</span>
                </motion.span>
              </AnimatePresence>
              <motion.span
                animate={{ rotate: modelMenuOpen ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className="inline-flex items-center justify-center shrink-0"
              >
                <ChevronDown className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
              </motion.span>
            </motion.button>

            <AnimatePresence>
              {modelMenuOpen && (
                <motion.div
                  role="listbox"
                  aria-label="Select CHAT model"
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute left-0 top-full mt-1.5 w-72 p-2 rounded-2xl bg-white dark:bg-[#2A2A2A] border border-neutral-200 dark:border-neutral-700 shadow-xl z-40 space-y-2 origin-top-left"
                >
                <div className="space-y-1">
                  {BOT_MODELS.map((model) => {
                    const isSelected = model.id === selectedModel;
                    return (
                      <motion.button
                        key={model.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                        onClick={() => {
                          setSelectedModel(model.id);
                          if (!model.supportsReasoning) {
                            setModelMenuOpen(false);
                          }
                        }}
                        className={`w-full flex items-start justify-between gap-3 p-2.5 rounded-xl text-left transition-colors ${
                          isSelected
                            ? 'bg-sky-500 text-white shadow-sm'
                            : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-900 dark:text-neutral-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{model.name}</p>
                          <p
                            className={`text-xs mt-0.5 leading-snug ${
                              isSelected
                                ? 'text-sky-50'
                                : 'text-neutral-500 dark:text-neutral-400'
                            }`}
                          >
                            {model.description}
                          </p>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-white shrink-0 mt-0.5" />}
                      </motion.button>
                    );
                  })}
                </div>

                {currentModel.supportsReasoning && (
                  <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700">
                    <p className="px-1.5 pb-1.5 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      Reasoning depth
                    </p>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900">
                      {REASONING_OPTIONS.map((opt) => {
                        const activeOpt = selectedReasoningDepth === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSelectedReasoningDepth(opt.id);
                              setModelMenuOpen(false);
                            }}
                            title={opt.hint}
                            className={`relative py-1.5 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                              activeOpt
                                ? 'text-white'
                                : 'text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white'
                            }`}
                          >
                            {activeOpt && (
                              <motion.span
                                layoutId="reasoning-depth-pill"
                                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                                className="absolute inset-0 rounded-lg bg-sky-500 shadow-xs"
                              />
                            )}
                            <span className="relative z-10">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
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
            <p className="text-xs font-medium text-neutral-600 dark:text-neutral-400 truncate">
              {activeChat.title}
            </p>
          </div>
        )}

        {/* Right: Quick Share / More Options + Theme Switch + New Chat */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeChat && (
            <>
              <button
                type="button"
                onClick={() => openShareModal(activeChat.id)}
                aria-label="Share conversation"
                title="Share"
                className="hidden sm:inline-flex min-w-[38px] min-h-[38px] items-center justify-center rounded-xl text-neutral-700 hover:text-neutral-950 hover:bg-white/60 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors active:scale-95"
              >
                <Share2 className="w-[17px] h-[17px]" />
              </button>

              <div ref={moreMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  aria-label="More conversation options"
                  aria-expanded={moreMenuOpen}
                  title="More options"
                  className="min-w-[40px] min-h-[40px] md:min-w-[38px] md:min-h-[38px] inline-flex items-center justify-center rounded-xl text-neutral-700 hover:text-neutral-950 hover:bg-white/60 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors active:scale-95"
                >
                  <MoreHorizontal className="w-[18px] h-[18px]" />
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
            whileHover={{ scale: 1.08, rotate: 10 }}
            whileTap={{ scale: 0.88, rotate: -15 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="min-w-[40px] min-h-[40px] md:min-w-[38px] md:min-h-[38px] inline-flex items-center justify-center rounded-xl text-neutral-700 hover:text-neutral-950 hover:bg-white/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors overflow-hidden"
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
                  <Sun className="w-[18px] h-[18px]" />
                ) : (
                  <Moon className="w-[18px] h-[18px]" />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          <motion.button
            type="button"
            onClick={createNewChat}
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 440, damping: 24 }}
            aria-label="New Chat"
            title="New Chat"
            className="group/new relative min-h-[40px] md:min-h-[38px] min-w-[40px] sm:min-w-0 inline-flex items-center justify-center gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium shadow-sm hover:shadow-[0_6px_18px_rgba(14,165,233,0.38)] overflow-hidden transition-colors whitespace-nowrap"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-1/2 -translate-x-[180%] group-hover/new:translate-x-[280%] -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out"
            />
            <SquarePen className="relative z-10 w-4 h-4 shrink-0 group-hover/new:-rotate-6 group-hover/new:scale-110 transition-transform duration-200" />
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
