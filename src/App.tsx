import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { BotProvider, useBot } from './context/BotContext';
import { SignInPage } from './components/auth/SignInPage';
import { BotLogo } from './components/common/BotLogo';
import { Sidebar } from './components/sidebar/Sidebar';
import { ChatInterface } from './components/chat/ChatInterface';
import { SearchChatsModal } from './components/modals/SearchChatsModal';
import { ArchivedChatsModal } from './components/modals/ArchivedChatsModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { ProfileModal } from './components/modals/ProfileModal';
import { HelpModal } from './components/modals/HelpModal';
import { AuthModal } from './components/modals/AuthModal';
import { ShareModal } from './components/modals/ShareModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';

function BotWorkspace() {
  const { toastMessage, authReady, isAuthenticated } = useBot();
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!isAuthenticated && pathname !== '/signin') {
      window.history.replaceState(null, '', '/signin');
      setPathname('/signin');
    } else if (isAuthenticated && pathname === '/signin') {
      window.history.replaceState(null, '', '/');
      setPathname('/');
    }
  }, [authReady, isAuthenticated, pathname]);

  const toastOverlay = (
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
  );

  if (!authReady) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-[#DCEEFF] dark:bg-[#212121] text-neutral-950 dark:text-white">
        <div className="flex flex-col items-center gap-3">
          <BotLogo size={36} showWordmark={false} />
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500" />
            <span>Checking session...</span>
          </div>
        </div>
        {toastOverlay}
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <SignInPage />
        {toastOverlay}
      </>
    );
  }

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

      {toastOverlay}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BotProvider>
        <BotWorkspace />
      </BotProvider>
    </ErrorBoundary>
  );
}
