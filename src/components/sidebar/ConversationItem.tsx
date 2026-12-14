import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Check,
  Download,
  Lock,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Share2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { Conversation } from '../../types/chat';

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  isStreaming: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onTogglePin: () => void;
  onToggleLock: () => void;
  onShare: () => void;
  onArchive: () => void;
  onExport: () => void;
  onRequestDelete: () => void;
}

export function ConversationItem({
  conversation,
  isActive,
  isStreaming,
  onSelect,
  onRename,
  onTogglePin,
  onToggleLock,
  onShare,
  onArchive,
  onExport,
  onRequestDelete,
}: ConversationItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(conversation.title);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftTitle(conversation.title);
  }, [conversation.title]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  useEffect(() => {
    if (isRenaming) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isRenaming]);

  const commitRename = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== conversation.title) {
      onRename(trimmed);
    } else {
      setDraftTitle(conversation.title);
    }
    setIsRenaming(false);
  };

  if (isRenaming) {
    return (
      <div className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-900">
        <input
          ref={inputRef}
          type="text"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') {
              setDraftTitle(conversation.title);
              setIsRenaming(false);
            }
          }}
          aria-label="Rename conversation"
          className="flex-1 min-w-0 bg-white dark:bg-[#212121] text-sm text-neutral-950 dark:text-white px-2 py-1 rounded border border-sky-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={commitRename}
          aria-label="Save title"
          className="p-1.5 rounded text-sky-600 dark:text-sky-400 hover:bg-neutral-200 dark:hover:bg-neutral-800"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDraftTitle(conversation.title);
            setIsRenaming(false);
          }}
          aria-label="Cancel rename"
          className="p-1.5 rounded text-neutral-500 hover:bg-neutral-200 dark:hover:bg-neutral-800"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const locked = Boolean(conversation.isLocked);

  return (
    <div
      ref={menuRef}
      className={`group relative flex items-center rounded-lg transition-colors ${
        isActive
          ? 'bg-neutral-100 dark:bg-neutral-800/90 text-neutral-950 dark:text-white font-medium'
          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/70 dark:hover:bg-neutral-800/50'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 flex items-center gap-2 text-left px-3 py-2 min-h-[38px] text-[13.5px] focus-visible:outline-2 focus-visible:outline-sky-500 rounded-lg"
      >
        {conversation.isPinned && (
          <Pin className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
        )}
        {locked && (
          <Lock className="w-3.5 h-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" />
        )}
        <span className="truncate flex-1">{conversation.title}</span>
        {isStreaming && (
          <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400 shrink-0">
            Typing
          </span>
        )}
      </button>

      <div className="pr-1.5 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((prev) => !prev);
          }}
          aria-label={`More options for ${conversation.title}`}
          aria-expanded={menuOpen}
          className={`min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80 transition-opacity ${
            menuOpen || isActive ? 'opacity-100' : 'opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 450, damping: 32 }}
            className="absolute right-2 top-full mt-1 z-40 w-48 py-1.5 rounded-xl bg-white dark:bg-[#2A2A2A] border border-neutral-200 dark:border-neutral-700 shadow-xl origin-top-right"
          >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onShare();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
          >
            <Share2 className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
            <span>Share</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onTogglePin();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
          >
            {conversation.isPinned ? (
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
              setMenuOpen(false);
              onToggleLock();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
          >
            {locked ? (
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
              setMenuOpen(false);
              if (locked) {
                onRename(conversation.title);
              } else {
                setIsRenaming(true);
              }
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
          >
            <Pencil className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
            <span>Rename</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onArchive();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
          >
            <Archive className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
            <span>Archive</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onExport();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
          >
            <Download className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
            <span>Export Markdown</span>
          </button>

          <div className="my-1 border-t border-neutral-200 dark:border-neutral-700" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onRequestDelete();
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left ${
              locked
                ? 'text-neutral-400 dark:text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </span>
            {locked && <span className="text-[11px]">Locked</span>}
          </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
