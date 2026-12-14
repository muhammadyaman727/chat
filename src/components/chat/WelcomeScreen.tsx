import React from 'react';
import { motion } from 'motion/react';
import { BotLogo } from '../common/BotLogo';

export function WelcomeScreen() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-2xl mx-auto flex flex-col items-center text-center px-4"
    >
      <div className="mb-3.5">
        <BotLogo size={42} showWordmark={false} />
      </div>

      <h1 className="font-display text-2xl sm:text-[30px] font-semibold tracking-tight text-neutral-950 dark:text-white text-balance leading-tight">
        How can I help you today?
      </h1>

      <p className="mt-1.5 font-display text-sm sm:text-base font-medium tracking-tight text-sky-700/85 dark:text-sky-400/90">
        Muhammad Yaman
      </p>
    </motion.div>
  );
}
