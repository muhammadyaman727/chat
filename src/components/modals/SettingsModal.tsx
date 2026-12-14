import React, { useState } from 'react';
import {
  Bell,
  Database,
  Download,
  Info,
  Monitor,
  Moon,
  Settings,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { BOT_MODELS } from '../../data/suggestedPrompts';
import { exportConversationsAsJson, persistence } from '../../services/persistence';
import type { FontSize, ReasoningDepth, ResponseStyle, SettingsTab, ThemeMode } from '../../types/chat';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Modal } from '../common/Modal';

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'general', label: 'General', icon: Settings },
  { id: 'personalization', label: 'Personalization', icon: SlidersHorizontal },
  { id: 'data', label: 'Data Controls', icon: Database },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'about', label: 'About', icon: Info },
];

const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Japanese', 'Indonesian', 'Portuguese'];

const RESPONSE_STYLES: Array<{ id: ResponseStyle; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced', desc: 'Clear, natural depth' },
  { id: 'concise', label: 'Concise', desc: 'Short and direct answers' },
  { id: 'detailed', label: 'Detailed', desc: 'Comprehensive explanations' },
  { id: 'technical', label: 'Technical', desc: 'Precision and implementation focus' },
  { id: 'creative', label: 'Creative', desc: 'Expressive and exploratory' },
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 border-b border-neutral-100 dark:border-neutral-800/80 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-neutral-950 dark:text-white">{label}</p>
        <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 mt-0.5 ${
          checked ? 'bg-sky-500' : 'bg-neutral-300 dark:bg-neutral-700'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white transition-transform transform ${
            checked ? 'translate-x-5.5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal() {
  const {
    activeModal,
    closeModal,
    settingsTab,
    setSettingsTab,
    settings,
    updateSettings,
    conversations,
    deleteAllChats,
    isAuthenticated,
    openModal,
    showToast,
  } = useBot();

  const [confirmClear, setConfirmClear] = useState(false);
  const [legalView, setLegalView] = useState<'none' | 'terms' | 'privacy'>('none');

  const isOpen = activeModal === 'settings';
  const storage = persistence.getStorageSummary();

  const handleDesktopNotifToggle = async (next: boolean) => {
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast('Browser notification permission was not granted');
        updateSettings({ desktopNotifications: false });
        return;
      }
    }
    updateSettings({ desktopNotifications: next });
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={closeModal}
        title="Settings"
        subtitle="Customize appearance, personalization, and workspace data"
        maxWidthClass="max-w-3xl"
      >
        <div className="flex flex-col md:flex-row min-h-[420px]">
          {/* Category Navigation */}
          <nav
            aria-label="Settings categories"
            className="flex md:flex-col gap-1 p-3 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 md:w-52 shrink-0 overflow-x-auto"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = settingsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSettingsTab(tab.id);
                    setLegalView('none');
                  }}
                  className={`min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-sky-500 text-white'
                      : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tab Content */}
          <div className="flex-1 p-5 space-y-6">
            {settingsTab === 'general' && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-semibold text-neutral-950 dark:text-white mb-2">
                    Theme
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ] as Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }>
                    ).map((item) => {
                      const Icon = item.icon;
                      const active = settings.theme === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateSettings({ theme: item.id })}
                          className={`min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${
                            active
                              ? 'border-sky-500 bg-sky-500 text-white'
                              : 'border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="settings-language"
                    className="block text-sm font-semibold text-neutral-950 dark:text-white mb-2"
                  >
                    Response Language
                  </label>
                  <select
                    id="settings-language"
                    value={settings.language}
                    onChange={(e) => updateSettings({ language: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-950 dark:text-white mb-2">
                    Message Font Size
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['small', 'medium', 'large'] as FontSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => updateSettings({ fontSize: size })}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-sm font-medium capitalize transition-colors ${
                          settings.fontSize === size
                            ? 'border-sky-500 bg-sky-500 text-white'
                            : 'border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'personalization' && (
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="custom-instructions"
                    className="block text-sm font-semibold text-neutral-950 dark:text-white mb-1"
                  >
                    Custom Instructions
                  </label>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mb-2">
                    Share context about your role, preferred stack, or formatting preferences so CHAT tailors every reply.
                  </p>
                  <textarea
                    id="custom-instructions"
                    rows={4}
                    value={settings.customInstructions}
                    onChange={(e) => updateSettings({ customInstructions: e.target.value })}
                    placeholder="Example: I am a TypeScript developer. Prefer concise code examples and highlight edge cases."
                    className="w-full p-3.5 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-sky-500 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-950 dark:text-white mb-2">
                    Preferred Response Style
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {RESPONSE_STYLES.map((style) => {
                      const active = settings.responseStyle === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => updateSettings({ responseStyle: style.id })}
                          className={`p-3 rounded-xl border text-left transition-colors ${
                            active
                              ? 'border-sky-500 bg-sky-500 text-white'
                              : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <p
                            className={`text-sm font-medium ${
                              active ? 'text-white' : 'text-neutral-950 dark:text-white'
                            }`}
                          >
                            {style.label}
                          </p>
                          <p
                            className={`text-xs mt-0.5 ${
                              active
                                ? 'text-sky-50'
                                : 'text-neutral-600 dark:text-neutral-400'
                            }`}
                          >
                            {style.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label
                      htmlFor="default-model"
                      className="block text-sm font-semibold text-neutral-950 dark:text-white mb-2"
                    >
                      Default Model
                    </label>
                    <select
                      id="default-model"
                      value={settings.defaultModel}
                      onChange={(e) =>
                        updateSettings({
                          defaultModel: e.target.value as typeof settings.defaultModel,
                        })
                      }
                      className="w-full h-11 px-3 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                    >
                      {BOT_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="default-reasoning"
                      className="block text-sm font-semibold text-neutral-950 dark:text-white mb-2"
                    >
                      Default Reasoning Depth
                    </label>
                    <select
                      id="default-reasoning"
                      value={settings.defaultReasoningDepth}
                      onChange={(e) =>
                        updateSettings({
                          defaultReasoningDepth: e.target.value as ReasoningDepth,
                        })
                      }
                      className="w-full h-11 px-3 rounded-xl bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                    >
                      <option value="low">Quick</option>
                      <option value="balanced">Balanced</option>
                      <option value="deep">Deep</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'data' && (
              <div className="space-y-5">
                <ToggleRow
                  label="Save Chat History"
                  description={
                    isAuthenticated
                      ? 'Automatically sync your conversations with Cloud Firestore and cache them locally.'
                      : 'Automatically store conversations in local browser persistence so you can return to them anytime.'
                  }
                  checked={settings.saveHistory}
                  onChange={(val) => updateSettings({ saveHistory: val })}
                />

                <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 space-y-2">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                    Workspace Storage Summary
                  </p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
                    {conversations.length} conversations · {conversations.reduce((acc, c) => acc + c.messages.length, 0)} messages · ~{storage.approxKb} KB cached {isAuthenticated ? '· Cloud synced' : '· Local mode'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-t border-neutral-100 dark:border-neutral-800">
                  <div>
                    <p className="text-sm font-medium text-neutral-950 dark:text-white">
                      Export All Conversations
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                      Download a complete JSON backup of your chats.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={conversations.length === 0}
                    onClick={() => exportConversationsAsJson(conversations)}
                    className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export JSON</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-t border-neutral-100 dark:border-neutral-800">
                  <div>
                    <p className="text-sm font-medium text-neutral-950 dark:text-white">
                      Clear All Conversations
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                      Permanently remove all active and archived chats.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={conversations.length === 0}
                    onClick={() => setConfirmClear(true)}
                    className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete All</span>
                  </button>
                </div>
              </div>
            )}

            {settingsTab === 'notifications' && (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                <ToggleRow
                  label="Response Completion Sound"
                  description="Play a subtle audio chime when CHAT finishes generating a reply."
                  checked={settings.soundNotifications}
                  onChange={(val) => updateSettings({ soundNotifications: val })}
                />
                <ToggleRow
                  label="Desktop Notifications"
                  description="Notify you via browser notifications when a response finishes while this tab is in the background."
                  checked={settings.desktopNotifications}
                  onChange={(val) => void handleDesktopNotifToggle(val)}
                />
                <ToggleRow
                  label="Product Updates"
                  description="Receive occasional notes about new CHAT models and interface improvements."
                  checked={settings.productUpdates}
                  onChange={(val) => updateSettings({ productUpdates: val })}
                />
              </div>
            )}

            {settingsTab === 'about' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                      CHAT AI Chat Application
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                      Version 1.0.0
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal('help')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium transition-colors"
                  >
                    Help & Support
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setLegalView((v) => (v === 'terms' ? 'none' : 'terms'))}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
                  >
                    <span>Terms and Conditions</span>
                    <span className="text-xs text-neutral-500">
                      {legalView === 'terms' ? 'Hide' : 'View'}
                    </span>
                  </button>
                  {legalView === 'terms' && (
                    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed space-y-2">
                      <p>
                        CHAT provides AI-assisted responses for informational, creative, and software development workflows. Generated content may contain inaccuracies and should be independently verified before critical decisions.
                      </p>
                      <p>
                        You retain full ownership of your prompts, uploaded files, and exported conversation transcripts.
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setLegalView((v) => (v === 'privacy' ? 'none' : 'privacy'))}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
                  >
                    <span>Privacy Policy</span>
                    <span className="text-xs text-neutral-500">
                      {legalView === 'privacy' ? 'Hide' : 'View'}
                    </span>
                  </button>
                  {legalView === 'privacy' && (
                    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed space-y-2">
                      <p>
                        Your conversation history, preferences, and profile details are stored locally in your browser unless you connect a cloud synchronization provider.
                      </p>
                      <p>
                        Messages submitted in chat are sent through the application server solely to generate your AI response.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={deleteAllChats}
        title="Clear all conversations?"
        description="This permanently removes all active and archived conversations stored in your browser. Export your chats first if you wish to keep a copy."
        confirmLabel="Clear all"
      />
    </>
  );
}
