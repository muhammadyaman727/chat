import React, { useState } from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { BotLogo } from '../common/BotLogo';
import { Modal } from '../common/Modal';

export function AuthModal() {
  const { activeModal, closeModal, profile, signIn } = useBot();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [error, setError] = useState<string | null>(null);

  const isOpen = activeModal === 'auth';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) {
      setError('Please enter your name and email address.');
      return;
    }
    signIn({ name: name.trim(), email: email.trim(), provider: 'email' });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Sign in to CHAT"
      subtitle="Continue in your workspace or switch account profile"
      maxWidthClass="max-w-md"
    >
      <div className="p-5 space-y-5">
        <div className="flex flex-col items-center text-center pt-1">
          <BotLogo size={36} showWordmark={false} />
          <h3 className="font-display text-lg font-semibold text-neutral-950 dark:text-white mt-3">
            Welcome back to CHAT
          </h3>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 max-w-xs">
            Your local conversation history and preferences remain intact on this device.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            signIn({
              name: name.trim() || profile.name,
              email: email.trim() || profile.email,
              provider: 'google',
            })
          }
          className="w-full min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-sm font-medium text-neutral-950 dark:text-white transition-colors"
        >
          <span>Continue with Google Profile</span>
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800" />
          <span className="shrink mx-3 text-xs text-neutral-400">or email</span>
          <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          )}
          <div>
            <label
              htmlFor="auth-name"
              className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1"
            >
              Name
            </label>
            <input
              id="auth-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-neutral-800 dark:text-neutral-200 mb-1"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors"
          >
            <span>Continue to Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </Modal>
  );
}
