import React from 'react';
import { motion } from 'motion/react';
import { BotLogo } from '../common/BotLogo';

export function WelcomeScreen() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-2xl mx-auto flex flex-col items-center text-center px-4"
    >
      <div className="mb-4 p-2.5 rounded-full bg-white/90 dark:bg-transparent ring-1 ring-white dark:ring-0 shadow-[0_0_32px_rgba(255,255,255,0.95)] dark:shadow-none">
        <BotLogo size={46} showWordmark={false} />
      </div>

      <h1 className="font-display text-2xl sm:text-[32px] font-semibold tracking-tight text-neutral-950 dark:text-white text-balance leading-tight">
        How can I help you today?
      </h1>

      <p className="mt-2 font-display text-base sm:text-lg font-semibold tracking-tight text-sky-600 dark:text-sky-400">
        Muhammad Yaman
      </p>
    </motion.div>
  );
}
