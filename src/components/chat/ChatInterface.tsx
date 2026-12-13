import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown } from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { ChatHeader } from './ChatHeader';
import { MessageInput } from './MessageInput';
import { MessageItem } from './MessageItem';
import { WelcomeScreen } from './WelcomeScreen';

export function ChatInterface() {
  const {
    activeChat,
    isStreaming,
    sendMessage,
    stopGenerating,
    regenerateResponse,
    editAndResend,
    setMessageFeedback,
    toggleLockChat,
  } = useBot();

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const shouldAutoScrollRef = useRef(true);

  const isEmptyChat = !activeChat || activeChat.messages.length === 0;

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 120;
    setShowScrollBottom(distanceFromBottom > 240);
  };

  useEffect(() => {
    shouldAutoScrollRef.current = true;
    setShowScrollBottom(false);
    bottomSentinelRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [activeChat?.id]);

  const lastMessageContent = activeChat?.messages[activeChat.messages.length - 1]?.content ?? '';
  const messageCount = activeChat?.messages.length ?? 0;

  useEffect(() => {
    if (shouldAutoScrollRef.current && !isEmptyChat) {
      bottomSentinelRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [messageCount, lastMessageContent, isStreaming, isEmptyChat]);

  const scrollToBottom = () => {
    shouldAutoScrollRef.current = true;
    bottomSentinelRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative flex-1 flex flex-col min-w-0 h-full bg-gradient-to-b from-[#D7ECFF] via-[#E4F3FF] to-[#D7ECFF] dark:from-[#212121] dark:via-[#212121] dark:to-[#212121] transition-colors duration-300">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_74%_56%_at_50%_42%,rgba(255,255,255,0.78)_0%,rgba(255,255,255,0.38)_45%,rgba(255,255,255,0)_82%)] dark:hidden transition-opacity duration-300"
      />
      <ChatHeader />

      <AnimatePresence mode="wait" initial={false}>
        {isEmptyChat ? (
          <motion.div
            key="welcome-home"
            initial={{ opacity: 0, y: 10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex-1 min-h-0 flex flex-col"
          >
            <div className="flex-1 min-h-0 overflow-y-auto flex items-center justify-center px-4 sm:px-6 pt-8 pb-[16dvh]">
              <WelcomeScreen />
            </div>
            <MessageInput
              isStreaming={isStreaming}
              isLocked={false}
              onSend={(content, attachments, options) => void sendMessage(content, attachments, options)}
              onStop={stopGenerating}
            />
          </motion.div>
        ) : (
          <motion.div
            key={activeChat.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex-1 min-h-0 flex flex-col"
          >
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto"
              >
                <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
                  {activeChat.messages.map((msg, idx) => {
                    const isLastAssistant =
                      msg.role === 'assistant' && idx === activeChat.messages.length - 1;
                    return (
                      <MessageItem
                        key={msg.id}
                        message={msg}
                        isStreaming={isStreaming && isLastAssistant}
                        isLocked={Boolean(activeChat.isLocked)}
                        onRegenerate={() => void regenerateResponse(msg.id)}
                        onEditAndResend={(newContent) => void editAndResend(msg.id, newContent)}
                        onFeedback={(fb) => setMessageFeedback(activeChat.id, msg.id, fb)}
                      />
                    );
                  })}
                  <div ref={bottomSentinelRef} className="h-2" />
                </div>
              </div>

              <AnimatePresence>
                {showScrollBottom && (
                  <motion.button
                    type="button"
                    onClick={scrollToBottom}
                    initial={{ opacity: 0, y: 10, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.9 }}
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    aria-label="Scroll to bottom"
                    className="absolute bottom-4 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full border border-neutral-200/90 dark:border-neutral-700/90 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md text-neutral-900 dark:text-white flex items-center justify-center shadow-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <MessageInput
              isStreaming={isStreaming}
              isLocked={Boolean(activeChat.isLocked)}
              onUnlock={() => toggleLockChat(activeChat.id)}
              onSend={(content, attachments, options) => void sendMessage(content, attachments, options)}
              onStop={stopGenerating}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
