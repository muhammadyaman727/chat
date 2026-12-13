import React, { useState } from 'react';
import { ChevronDown, Mic, Paperclip, Sparkles } from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { Modal } from '../common/Modal';

const FAQS = [
  {
    q: 'How are my conversations saved?',
    a: 'Conversations are automatically saved locally in your browser so you can switch chats, search past threads, pin important topics, or export them as JSON or Markdown.',
  },
  {
    q: 'What files can I attach in chat?',
    a: 'You can attach images (PNG, JPG, WebP) for visual analysis as well as text, Markdown, JSON, CSV, and source code files up to 5 MB each.',
  },
  {
    q: 'How do Custom Instructions work?',
    a: 'Open Settings → Personalization to set your preferred response style, language, and custom instructions. CHAT applies them to every new reply automatically.',
  },
];

export function HelpModal() {
  const { activeModal, closeModal, openModal } = useBot();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const isOpen = activeModal === 'help';

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Help & Support"
      subtitle="Features and answers for getting the most out of CHAT"
      maxWidthClass="max-w-xl"
    >
      <div className="p-5 space-y-6">
        {/* Key Features */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800">
            <Paperclip className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-sm font-semibold text-neutral-950 dark:text-white">
              Attachments
            </p>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
              Analyze images, logs, and code files directly in chat.
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800">
            <Mic className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-sm font-semibold text-neutral-950 dark:text-white">
              Voice Input
            </p>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
              Dictate prompts hands-free in supported browsers.
            </p>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800">
            <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-sm font-semibold text-neutral-950 dark:text-white">
              Reasoning Modes
            </p>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
              Switch between Quick, Balanced, and Deep analysis.
            </p>
          </div>
        </div>

        {/* FAQ */}
        <div>
          <h3 className="text-sm font-semibold text-neutral-950 dark:text-white mb-2.5">
            Frequently Asked Questions
          </h3>
          <div className="space-y-2">
            {FAQS.map((faq, idx) => {
              const expanded = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(expanded ? null : idx)}
                    aria-expanded={expanded}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-neutral-950 dark:text-white hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {expanded && (
                    <div className="px-4 pb-3.5 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end">
          <button
            type="button"
            onClick={() => openModal('settings', 'general')}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium transition-colors"
          >
            Open Settings
          </button>
        </div>
      </div>
    </Modal>
  );
}
