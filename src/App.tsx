import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BotProvider, useBot } from './context/BotContext';
import { Sidebar } from './components/sidebar/Sidebar';
import { ChatInterface } from './components/chat/ChatInterface';
import { SearchChatsModal } from './components/modals/SearchChatsModal';
import { ArchivedChatsModal } from './components/modals/ArchivedChatsModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { ProfileModal } from './components/modals/ProfileModal';
import { HelpModal } from './components/modals/HelpModal';
import { AuthModal } from './components/modals/AuthModal';
import { ShareModal } from './components/modals/ShareModal';

function BotWorkspace() {
  const { toastMessage } = useBot();

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-white dark:bg-[#212121] text-neutral-950 dark:text-white">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <ChatInterface />
      </main>

      <SearchChatsModal />
      <ArchivedChatsModal />
      <SettingsModal />
      <ProfileModal />
      <HelpModal />
      <AuthModal />
      <ShareModal />

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={toastMessage}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 30 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-medium shadow-xl border border-neutral-800 dark:border-neutral-200 pointer-events-none whitespace-nowrap"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <BotProvider>
      <BotWorkspace />
    </BotProvider>
  );
}
