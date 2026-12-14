import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  ChevronUp,
  HelpCircle,
  History,
  Loader2,
  LogOut,
  Search,
  Settings,
  SlidersHorizontal,
  SquarePen,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { getUserInitials } from '../../services/auth';
import { exportConversationAsMarkdown } from '../../services/persistence';
import { groupConversations } from '../../utils/dateGroups';
import { BotLogo } from '../common/BotLogo';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { GoogleGlyph } from '../common/GoogleGlyph';
import { ConversationItem } from './ConversationItem';

function SidebarToggleIcon({
  isOpen,
  hovered,
}: {
  isOpen: boolean;
  hovered: boolean;
}) {
  const arrowNudge = hovered ? (isOpen ? -2 : 2) : 0;

  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="overflow-visible"
    >
      {/* Sleek vertical rail bar */}
      <motion.line
        x1="5"
        x2="5"
        initial={false}
        animate={{
          y1: hovered ? 4.5 : 5.5,
          y2: hovered ? 19.5 : 18.5,
          opacity: isOpen ? 1 : 0.75,
        }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      />

      {/* Staggered double chevrons that flip and slide smoothly */}
      <motion.g
        initial={false}
        animate={{
          rotate: isOpen ? 0 : 180,
          x: arrowNudge,
        }}
        style={{ originX: '14px', originY: '12px' }}
        transition={{ type: 'spring', stiffness: 400, damping: 26 }}
      >
        <motion.path
          d="M13 7.5L8.5 12L13 16.5"
          initial={false}
          animate={{
            x: hovered ? -0.8 : 0,
          }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        />
        <motion.path
          d="M18.5 7.5L14 12L18.5 16.5"
          initial={false}
          animate={{
            opacity: hovered ? 1 : 0.55,
            x: hovered ? 0.6 : 0,
          }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        />
      </motion.g>
    </svg>
  );
}

export function Sidebar() {
  const {
    activeConversations,
    archivedConversations,
    activeChatId,
    streamingChatId,
    sidebarOpen,
    mobileDrawerOpen,
    profile,
    isAuthenticated,
    authReady,
    authLoading,
    setSidebarOpen,
    setMobileDrawerOpen,
    createNewChat,
    selectChat,
    renameChat,
    togglePinChat,
    toggleLockChat,
    toggleArchiveChat,
    deleteChat,
    deleteAllChats,
    openModal,
    openShareModal,
    showToast,
    signInWithGoogle,
    signOut,
  } = useBot();

  const [showInlineFilter, setShowInlineFilter] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [toggleHovered, setToggleHovered] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleContinueWithGoogle = async () => {
    if (googleBusy || authLoading) return;
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setGoogleBusy(false);
    }
  };

  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const historyListRef = useRef<HTMLDivElement | null>(null);
  const filterInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setProfileMenuOpen(false);
  }, [sidebarOpen]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [profileMenuOpen]);

  const filteredConversations = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return activeConversations;
    return activeConversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [activeConversations, filterText]);

  const grouped = useMemo(
    () => groupConversations(filteredConversations),
    [filteredConversations]
  );

  const handleChatHistoryClick = () => {
    setShowInlineFilter((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => filterInputRef.current?.focus(), 50);
      } else {
        setFilterText('');
      }
      return next;
    });
    historyListRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderProfilePopover = (isMobile: boolean, isCollapsedRail: boolean) => (
    <motion.div
      role="menu"
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
      className={`py-1.5 rounded-2xl bg-white dark:bg-[#2A2A2A] border border-neutral-200 dark:border-neutral-700 shadow-xl z-40 max-h-[70vh] overflow-y-auto ${
        isCollapsedRail
          ? 'absolute bottom-0 left-full ml-2.5 w-64 origin-bottom-left'
          : 'absolute bottom-full left-2.5 right-2.5 mb-2 origin-bottom'
      }`}
    >
      <div className="flex items-center gap-3 px-3.5 py-2.5 border-b border-neutral-100 dark:border-neutral-800">
        {profile.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt={profile.name}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover shrink-0 border border-neutral-200 dark:border-neutral-700"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-sky-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {getUserInitials(profile.name)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
            {profile.name}
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
            {profile.email}
          </p>
        </div>
      </div>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setProfileMenuOpen(false);
          if (isMobile) setMobileDrawerOpen(false);
          openModal('profile');
        }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
      >
        <User className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
        <span>Profile & Account</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setProfileMenuOpen(false);
          if (isMobile) setMobileDrawerOpen(false);
          openModal('search');
        }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
      >
        <Search className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
        <span>Search Chats</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setProfileMenuOpen(false);
          if (isMobile) setMobileDrawerOpen(false);
          openModal('archived');
        }}
        className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
      >
        <span className="flex items-center gap-2.5">
          <Archive className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
          <span>Archived Chats</span>
        </span>
        {archivedConversations.length > 0 && (
          <span className="text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
            {archivedConversations.length}
          </span>
        )}
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setProfileMenuOpen(false);
          if (isMobile) setMobileDrawerOpen(false);
          openModal('settings', 'personalization');
        }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
      >
        <SlidersHorizontal className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
        <span>Personalization</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setProfileMenuOpen(false);
          if (isMobile) setMobileDrawerOpen(false);
          openModal('settings', 'general');
        }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
      >
        <Settings className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
        <span>Settings</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setProfileMenuOpen(false);
          if (isMobile) setMobileDrawerOpen(false);
          openModal('help');
        }}
        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
      >
        <HelpCircle className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
        <span>Help & Support</span>
      </button>
      {activeConversations.length > 0 && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setProfileMenuOpen(false);
            setConfirmClearAll(true);
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
        >
          <Trash2 className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
          <span>Clear Conversations</span>
        </button>
      )}
      <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />
      {isAuthenticated ? (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setProfileMenuOpen(false);
            if (isMobile) setMobileDrawerOpen(false);
            setConfirmSignOut(true);
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      ) : (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setProfileMenuOpen(false);
            if (isMobile) setMobileDrawerOpen(false);
            void handleContinueWithGoogle();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-left"
        >
          <GoogleGlyph className="w-4 h-4 shrink-0" />
          <span>Continue with Google</span>
        </button>
      )}
    </motion.div>
  );

  const renderSidebarInner = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-white dark:bg-[#171717] border-r border-neutral-200/60 dark:border-neutral-800/70 text-neutral-950 dark:text-white select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 px-3.5 h-14 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={createNewChat}
            className="rounded-lg p-1 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors focus-visible:outline-2 focus-visible:outline-sky-500"
            aria-label="CHAT Home / New Chat"
          >
            <BotLogo size={26} />
          </button>

          <button
            type="button"
            onClick={() => {
              if (isMobile) setMobileDrawerOpen(false);
              openModal('search');
            }}
            title="Search Chats"
            aria-label="Search Chats"
            className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-neutral-700 hover:text-sky-600 hover:bg-neutral-200/70 dark:text-neutral-300 dark:hover:text-sky-400 dark:hover:bg-neutral-800 transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-neutral-700 hover:text-neutral-950 hover:bg-neutral-200/70 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <motion.button
            type="button"
            onClick={() => {
              setToggleHovered(false);
              setSidebarOpen(false);
            }}
            onMouseEnter={() => setToggleHovered(true)}
            onMouseLeave={() => setToggleHovered(false)}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl text-neutral-700 hover:text-sky-600 hover:bg-neutral-200/80 dark:text-neutral-300 dark:hover:text-sky-400 dark:hover:bg-neutral-800 transition-colors"
          >
            <SidebarToggleIcon isOpen={true} hovered={toggleHovered} />
          </motion.button>
        )}
      </div>

      {/* Chat History Option */}
      <div className="px-3 pb-2 space-y-1 shrink-0">
        <nav aria-label="Sidebar history navigation" className="space-y-0.5">
          <button
            type="button"
            onClick={handleChatHistoryClick}
            className={`w-full min-h-[36px] flex items-center justify-between px-3 py-1.5 rounded-lg text-[13.5px] transition-colors ${
              showInlineFilter
                ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-950 dark:text-white font-medium'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/80 dark:hover:bg-neutral-800/60'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <History className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
              <span>Chat History</span>
            </span>
            <span className="text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
              {activeConversations.length}
            </span>
          </button>
        </nav>

        <AnimatePresence>
          {showInlineFilter && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pt-1.5 overflow-hidden"
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={filterInputRef}
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter history..."
                  aria-label="Filter chat history"
                  className="w-full h-9 pl-8 pr-8 text-xs rounded-xl bg-white dark:bg-[#212121] border border-neutral-200 dark:border-neutral-700 text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-sky-500"
                />
                {filterText && (
                  <button
                    type="button"
                    onClick={() => setFilterText('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Scrollable Conversation Groups */}
      <div
        ref={historyListRef}
        className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4"
      >
        {grouped.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {filterText
                ? 'No conversations match your filter.'
                : 'No conversations yet. Start a new chat.'}
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label} className="space-y-0.5">
              <div className="flex items-center justify-between px-3 py-1">
                <h3 className="text-[11px] font-medium tracking-wide text-neutral-400 dark:text-neutral-500">
                  {group.label}
                </h3>
                {group.label === grouped[0].label && activeConversations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="text-[11px] text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  >
                    Clear all
                  </button>
                )}
              </div>
              {group.items.map((conv) => (
                <ConversationItem
                  key={conv.id}
                  conversation={conv}
                  isActive={conv.id === activeChatId}
                  isStreaming={conv.id === streamingChatId}
                  onSelect={() => selectChat(conv.id)}
                  onRename={(title) => renameChat(conv.id, title)}
                  onTogglePin={() => togglePinChat(conv.id)}
                  onToggleLock={() => toggleLockChat(conv.id)}
                  onShare={() => {
                    if (isMobile) setMobileDrawerOpen(false);
                    openShareModal(conv.id);
                  }}
                  onArchive={() => toggleArchiveChat(conv.id)}
                  onExport={() => exportConversationAsMarkdown(conv)}
                  onRequestDelete={() => {
                    if (conv.isLocked) {
                      showToast('Conversation is locked. Unlock it before deleting.');
                      return;
                    }
                    setDeleteTargetId(conv.id);
                  }}
                />
              ))}
            </div>
          ))
        )}
      </div>

      {/* User Profile Section */}
      <div
        ref={profileMenuRef}
        className="relative p-2.5 border-t border-neutral-200/55 dark:border-neutral-800/60 shrink-0 pb-[max(0.625rem,env(safe-area-inset-bottom))] space-y-1.5"
      >
        <AnimatePresence>
          {profileMenuOpen && renderProfilePopover(isMobile, false)}
        </AnimatePresence>

        {authReady && !isAuthenticated && (
          <motion.button
            type="button"
            disabled={googleBusy || authLoading}
            onClick={() => {
              if (isMobile) setMobileDrawerOpen(false);
              void handleContinueWithGoogle();
            }}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 440, damping: 26 }}
            className="w-full min-h-[42px] flex items-center justify-center gap-2.5 px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-50 dark:bg-[#222222] dark:hover:bg-[#282828] border border-neutral-200/90 hover:border-sky-300/90 dark:border-neutral-700/80 dark:hover:border-sky-500/40 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_14px_rgba(14,165,233,0.12)] text-[13px] font-medium text-neutral-950 dark:text-white transition-all whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {googleBusy || authLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-sky-500 shrink-0" />
            ) : (
              <GoogleGlyph className="w-4 h-4 shrink-0" />
            )}
            <span>{googleBusy || authLoading ? 'Connecting...' : 'Continue with Google'}</span>
          </motion.button>
        )}

        <button
          type="button"
          onClick={() => setProfileMenuOpen((prev) => !prev)}
          aria-expanded={profileMenuOpen}
          aria-label="Open account menu"
          className="w-full min-h-[48px] flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors text-left"
        >
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-neutral-200 dark:border-neutral-700"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-sky-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getUserInitials(profile.name)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-neutral-950 dark:text-white truncate">
              {profile.name}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
              {profile.roleTitle}
            </p>
          </div>
          <ChevronUp
            className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform duration-150 ${
              profileMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>
    </div>
  );

  const renderCollapsedRail = () => (
    <div className="flex flex-col items-center justify-between h-full w-full py-2.5 bg-white dark:bg-[#171717] border-r border-neutral-200/60 dark:border-neutral-800/70 text-neutral-950 dark:text-white select-none">
      {/* Top Icons */}
      <div className="flex flex-col items-center gap-2">
        <div className="relative group">
          <motion.button
            type="button"
            onClick={createNewChat}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.93 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            aria-label="CHAT Home / New Chat"
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors"
          >
            <BotLogo size={26} showWordmark={false} />
          </motion.button>
          <span className="pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium whitespace-nowrap shadow-md z-40">
            CHAT
          </span>
        </div>

        <div className="relative group">
          <motion.button
            type="button"
            onClick={() => {
              setToggleHovered(false);
              setSidebarOpen(true);
            }}
            onMouseEnter={() => setToggleHovered(true)}
            onMouseLeave={() => setToggleHovered(false)}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            aria-label="Expand sidebar"
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-neutral-700 hover:text-sky-600 hover:bg-neutral-200/80 dark:text-neutral-300 dark:hover:text-sky-400 dark:hover:bg-neutral-800 transition-colors"
          >
            <SidebarToggleIcon isOpen={false} hovered={toggleHovered} />
          </motion.button>
          <span className="pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium whitespace-nowrap shadow-md z-40">
            Expand sidebar
          </span>
        </div>

        <div className="w-6 h-px bg-neutral-200/60 dark:bg-neutral-800/60 my-0.5" />

        <div className="relative group">
          <motion.button
            type="button"
            onClick={() => openModal('search')}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.93 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            aria-label="Search Chats"
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-neutral-700 hover:text-sky-600 hover:bg-neutral-200/70 dark:text-neutral-300 dark:hover:text-sky-400 dark:hover:bg-neutral-800 transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </motion.button>
          <span className="pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium whitespace-nowrap shadow-md z-40">
            Search
          </span>
        </div>

        <div className="relative group">
          <motion.button
            type="button"
            onClick={createNewChat}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.93 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            aria-label="New Chat"
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center bg-sky-500 hover:bg-sky-600 text-white transition-colors"
          >
            <SquarePen className="w-[18px] h-[18px]" />
          </motion.button>
          <span className="pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium whitespace-nowrap shadow-md z-40">
            New Chat
          </span>
        </div>

        <div className="relative group">
          <motion.button
            type="button"
            onClick={() => openModal('settings', 'general')}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.93 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            aria-label="Settings"
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-neutral-700 hover:text-sky-600 hover:bg-neutral-200/70 dark:text-neutral-300 dark:hover:text-sky-400 dark:hover:bg-neutral-800 transition-colors"
          >
            <Settings className="w-[18px] h-[18px]" />
          </motion.button>
          <span className="pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium whitespace-nowrap shadow-md z-40">
            Settings
          </span>
        </div>
      </div>

      {/* Bottom Google Quick Action & Profile Avatar */}
      <div ref={profileMenuRef} className="relative flex flex-col items-center gap-2">
        <AnimatePresence>
          {profileMenuOpen && renderProfilePopover(false, true)}
        </AnimatePresence>
        {authReady && !isAuthenticated && (
          <div className="relative group">
            <motion.button
              type="button"
              disabled={googleBusy || authLoading}
              onClick={() => void handleContinueWithGoogle()}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.93 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              aria-label="Continue with Google"
              className="w-10 h-10 rounded-xl inline-flex items-center justify-center bg-white dark:bg-[#222222] border border-neutral-200/90 dark:border-neutral-700/80 hover:border-sky-300 shadow-xs transition-colors disabled:opacity-60"
            >
              {googleBusy || authLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
              ) : (
                <GoogleGlyph className="w-4 h-4" />
              )}
            </motion.button>
            <span className="pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium whitespace-nowrap shadow-md z-40">
              Continue with Google
            </span>
          </div>
        )}
        <div className="relative group">
          <motion.button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.93 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            aria-expanded={profileMenuOpen}
            aria-label="Open account menu"
            className="w-10 h-10 rounded-xl inline-flex items-center justify-center hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors"
          >
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-sky-500 text-white text-xs font-semibold flex items-center justify-center">
                {getUserInitials(profile.name)}
              </div>
            )}
          </motion.button>
          {!profileMenuOpen && (
            <span className="pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium whitespace-nowrap shadow-md z-40">
              {profile.name}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar (Expanded 272px <-> Modern 64px Icon Rail) */}
      <motion.aside
        aria-label="Desktop sidebar"
        initial={false}
        animate={{ width: sidebarOpen ? 272 : 64 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34, mass: 0.85 }}
        className="hidden md:block shrink-0 relative h-full"
      >
        <AnimatePresence mode="wait" initial={false}>
          {sidebarOpen ? (
            <motion.div
              key="expanded"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="w-[272px] h-full"
            >
              {renderSidebarInner(false)}
            </motion.div>
          ) : (
            <motion.div
              key="collapsed"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="w-[64px] h-full"
            >
              {renderCollapsedRail()}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.aside>

      {/* Mobile Slide-Out Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
              onClick={() => setMobileDrawerOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              aria-label="Mobile navigation drawer"
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="relative z-10 w-[290px] max-w-[85vw] h-full"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) deleteChat(deleteTargetId);
        }}
        title="Delete conversation?"
        description="This conversation and all of its messages will be permanently removed from your history."
        confirmLabel="Delete"
      />

      <ConfirmDialog
        isOpen={confirmClearAll}
        onClose={() => setConfirmClearAll(false)}
        onConfirm={deleteAllChats}
        title="Clear all conversations?"
        description="This will permanently delete all active and archived conversations stored in your workspace. This action cannot be undone."
        confirmLabel="Delete all"
      />

      <ConfirmDialog
        isOpen={confirmSignOut}
        onClose={() => setConfirmSignOut(false)}
        onConfirm={() => void signOut()}
        title="Sign out of CHAT?"
        description="You will be signed out of your account on this device. Your saved cloud conversations will remain safely stored and restore the next time you sign in."
        confirmLabel="Sign out"
      />
    </>
  );
}
