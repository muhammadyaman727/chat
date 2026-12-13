import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authService } from '../services/auth';
import { generateConversationTitle, generateMediaResponse, streamChatCompletion } from '../services/chatApi';
import { DEFAULT_SETTINGS, persistence } from '../services/persistence';
import type {
  ActiveModal,
  Attachment,
  AuthProvider,
  BotModelId,
  ChatMessage,
  Conversation,
  ReasoningDepth,
  SendMessageOptions,
  SettingsTab,
  UserProfile,
  UserSettings,
} from '../types/chat';

interface BotContextValue {
  conversations: Conversation[];
  activeConversations: Conversation[];
  archivedConversations: Conversation[];
  activeChat: Conversation | null;
  activeChatId: string | null;
  streamingChatId: string | null;
  isStreaming: boolean;
  selectedModel: BotModelId;
  selectedReasoningDepth: ReasoningDepth;
  sidebarOpen: boolean;
  mobileDrawerOpen: boolean;
  activeModal: ActiveModal;
  shareChatId: string | null;
  settingsTab: SettingsTab;
  settings: UserSettings;
  profile: UserProfile;
  isAuthenticated: boolean;
  resolvedTheme: 'light' | 'dark';
  toastMessage: string | null;
  setSidebarOpen: (open: boolean) => void;
  setMobileDrawerOpen: (open: boolean) => void;
  openModal: (modal: ActiveModal, settingsTab?: SettingsTab) => void;
  openShareModal: (chatId: string) => void;
  closeModal: () => void;
  setSettingsTab: (tab: SettingsTab) => void;
  showToast: (message: string) => void;
  setSelectedModel: (model: BotModelId) => void;
  setSelectedReasoningDepth: (depth: ReasoningDepth) => void;
  createNewChat: () => void;
  selectChat: (id: string) => void;
  renameChat: (id: string, title: string) => void;
  togglePinChat: (id: string) => void;
  toggleLockChat: (id: string) => void;
  toggleArchiveChat: (id: string) => void;
  deleteChat: (id: string) => void;
  deleteAllChats: () => void;
  sendMessage: (content: string, attachments?: Attachment[], options?: SendMessageOptions) => Promise<void>;
  stopGenerating: () => void;
  regenerateResponse: (assistantMessageId: string) => Promise<void>;
  editAndResend: (userMessageId: string, newContent: string) => Promise<void>;
  setMessageFeedback: (conversationId: string, messageId: string, feedback: 'up' | 'down' | null) => void;
  updateSettings: (updates: Partial<UserSettings>) => void;
  updateProfile: (updates: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarUrl' | 'roleTitle' | 'syncEnabled'>>) => void;
  signIn: (payload: { name: string; email: string; provider: AuthProvider }) => void;
  signOut: () => void;
  deleteAccount: () => void;
}

const BotContext = createContext<BotContextValue | null>(null);

function playCompletionTone(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // Ignore audio context restriction
  }
}

export function BotProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>(() => persistence.loadConversations());
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const savedId = persistence.loadActiveChatId();
    const loaded = persistence.loadConversations();
    return loaded.some((c) => c.id === savedId && !c.isArchived) ? savedId : null;
  });
  const [settings, setSettings] = useState<UserSettings>(() => persistence.loadSettings());
  const [profile, setProfile] = useState<UserProfile>(() => authService.getCurrentProfile());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => persistence.loadSessionActive());

  const [selectedModel, setSelectedModelState] = useState<BotModelId>(() => persistence.loadSettings().defaultModel);
  const [selectedReasoningDepth, setSelectedReasoningDepthState] = useState<ReasoningDepth>(
    () => persistence.loadSettings().defaultReasoningDepth
  );

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [shareChatId, setShareChatId] = useState<string | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [streamingChatId, setStreamingChatId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  // Listen to OS dark mode changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : settings.theme;

  // Apply theme & font-size variables to documentElement
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    const sizeMap: Record<UserSettings['fontSize'], string> = {
      small: '14px',
      medium: '15px',
      large: '16.5px',
    };
    document.documentElement.style.setProperty('--bot-font-size', sizeMap[settings.fontSize]);
  }, [settings.fontSize]);

  // Persist conversations when saveHistory is enabled (defer heavy JSON stringify until streaming settles)
  useEffect(() => {
    if (!settings.saveHistory) return;
    if (streamingChatId !== null) return;
    persistence.saveConversations(conversations);
  }, [conversations, settings.saveHistory, streamingChatId]);

  useEffect(() => {
    persistence.saveActiveChatId(activeChatId);
  }, [activeChatId]);

  useEffect(() => {
    persistence.saveSettings(settings);
  }, [settings]);

  // Global keyboard shortcuts (Cmd/Ctrl+K search, Cmd/Ctrl+B sidebar, Cmd/Ctrl+Shift+O new chat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'search' ? null : 'search'));
      } else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setActiveChatId(null);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeConversations = useMemo(
    () => conversations.filter((c) => !c.isArchived),
    [conversations]
  );

  const archivedConversations = useMemo(
    () => conversations.filter((c) => c.isArchived).sort((a, b) => b.updatedAt - a.updatedAt),
    [conversations]
  );

  const activeChat = useMemo(
    () => conversations.find((c) => c.id === activeChatId) ?? null,
    [conversations, activeChatId]
  );

  const openModal = useCallback((modal: ActiveModal, tab?: SettingsTab) => {
    if (tab) setSettingsTab(tab);
    setActiveModal(modal);
  }, []);

  const openShareModal = useCallback((chatId: string) => {
    setShareChatId(chatId);
    setActiveModal('share');
  }, []);

  const closeModal = useCallback(() => {
    setActiveModal(null);
    setShareChatId(null);
  }, []);

  const setSelectedModel = useCallback(
    (model: BotModelId) => {
      setSelectedModelState(model);
      if (activeChatId) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeChatId ? { ...c, model } : c))
        );
      }
    },
    [activeChatId]
  );

  const setSelectedReasoningDepth = useCallback(
    (depth: ReasoningDepth) => {
      setSelectedReasoningDepthState(depth);
      if (activeChatId) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeChatId ? { ...c, reasoningDepth: depth } : c))
        );
      }
    },
    [activeChatId]
  );

  const createNewChat = useCallback(() => {
    setActiveChatId(null);
    setSelectedModelState(settingsRef.current.defaultModel);
    setSelectedReasoningDepthState(settingsRef.current.defaultReasoningDepth);
    setMobileDrawerOpen(false);
  }, []);

  const selectChat = useCallback((id: string) => {
    const target = conversationsRef.current.find((c) => c.id === id);
    if (target) {
      setActiveChatId(id);
      setSelectedModelState(target.model);
      setSelectedReasoningDepthState(target.reasoningDepth);
      if (target.isArchived) {
        setConversations((prev) =>
          prev.map((c) => (c.id === id ? { ...c, isArchived: false } : c))
        );
      }
    }
    setMobileDrawerOpen(false);
  }, []);

  const renameChat = useCallback(
    (id: string, title: string) => {
      const target = conversationsRef.current.find((c) => c.id === id);
      if (target?.isLocked) {
        showToast('Conversation is locked. Unlock it to rename.');
        return;
      }
      const trimmed = title.trim();
      if (!trimmed) return;
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: trimmed } : c))
      );
      showToast('Conversation renamed');
    },
    [showToast]
  );

  const togglePinChat = useCallback(
    (id: string) => {
      let nowPinned = false;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          nowPinned = !c.isPinned;
          return { ...c, isPinned: nowPinned };
        })
      );
      showToast(nowPinned ? 'Conversation pinned' : 'Conversation unpinned');
    },
    [showToast]
  );

  const toggleLockChat = useCallback(
    (id: string) => {
      let nowLocked = false;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          nowLocked = !c.isLocked;
          return { ...c, isLocked: nowLocked };
        })
      );
      showToast(nowLocked ? 'Conversation locked' : 'Conversation unlocked');
    },
    [showToast]
  );

  const toggleArchiveChat = useCallback(
    (id: string) => {
      let nowArchived = false;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          nowArchived = !c.isArchived;
          return { ...c, isArchived: nowArchived, isPinned: nowArchived ? false : c.isPinned };
        })
      );
      if (activeChatId === id && nowArchived) {
        setActiveChatId(null);
      }
      showToast(nowArchived ? 'Conversation archived' : 'Conversation restored');
    },
    [activeChatId, showToast]
  );

  const deleteChat = useCallback(
    (id: string) => {
      const target = conversationsRef.current.find((c) => c.id === id);
      if (target?.isLocked) {
        showToast('Conversation is locked. Unlock it before deleting.');
        return;
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeChatId === id) {
        setActiveChatId(null);
      }
      showToast('Conversation deleted');
    },
    [activeChatId, showToast]
  );

  const deleteAllChats = useCallback(() => {
    abortControllerRef.current?.abort();
    setStreamingChatId(null);
    setConversations([]);
    setActiveChatId(null);
    persistence.saveConversations([]);
    showToast('All conversations cleared');
  }, [showToast]);

  const stopGenerating = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreamingChatId(null);
  }, []);

  const streamReplyIntoConversation = useCallback(
    async (
      conversationId: string,
      historyForApi: ChatMessage[],
      assistantMessageId: string,
      model: BotModelId,
      reasoningDepth: ReasoningDepth,
      options?: SendMessageOptions
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setStreamingChatId(conversationId);

      try {
        if (options?.mode === 'image' || options?.mode === 'video') {
          const latestUser = [...historyForApi].reverse().find((m) => m.role === 'user');
          const result = await generateMediaResponse({
            endpoint: options.mode === 'image' ? '/api/chat/image' : '/api/chat/video',
            prompt: latestUser?.content ?? '',
            attachments: latestUser?.attachments,
            signal: controller.signal,
          });

          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== conversationId) return c;
              return {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) =>
                  m.id === assistantMessageId
                    ? {
                        ...m,
                        content: result.text || (options.mode === 'image' ? 'Created image:' : 'Created video:'),
                        generatedMedia: result.media,
                        isError: false,
                      }
                    : m
                ),
              };
            })
          );
        } else {
          let pendingText = '';
          let rafId: number | null = null;

          const flushPendingText = () => {
            rafId = null;
            if (!pendingText) return;
            const delta = pendingText;
            pendingText = '';
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== conversationId) return c;
                return {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMessageId
                      ? { ...m, content: m.content + delta, isError: false }
                      : m
                  ),
                };
              })
            );
          };

          try {
            await streamChatCompletion({
              messages: historyForApi,
              model,
              reasoningDepth,
              webSearch: Boolean(options?.webSearch),
              settings: settingsRef.current,
              signal: controller.signal,
              onChunk: (chunkText) => {
                pendingText += chunkText;
                if (rafId === null) {
                  rafId = window.requestAnimationFrame(flushPendingText);
                }
              },
              onSources: (sources) => {
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.id !== conversationId) return c;
                    return {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMessageId ? { ...m, sources } : m
                      ),
                    };
                  })
                );
              },
            });
          } finally {
            if (rafId !== null) {
              window.cancelAnimationFrame(rafId);
              rafId = null;
            }
            flushPendingText();
          }
        }

        if (settingsRef.current.soundNotifications) {
          playCompletionTone();
        }
        if (
          settingsRef.current.desktopNotifications &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted' &&
          document.hidden
        ) {
          new Notification('CHAT finished responding', {
            body: 'Your response is ready to read.',
          });
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          return;
        }
        const message = err instanceof Error ? err.message : 'Unable to reach CHAT right now.';
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== conversationId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMessageId
                  ? {
                      ...m,
                      content: m.content ? `${m.content}\n\n${message}` : message,
                      isError: true,
                    }
                  : m
              ),
            };
          })
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setStreamingChatId((prev) => (prev === conversationId ? null : prev));
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (content: string, attachments: Attachment[] = [], options?: SendMessageOptions) => {
      const trimmed = content.trim();
      if (!trimmed && attachments.length === 0) return;

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: trimmed,
        createdAt: Date.now(),
        attachments: attachments.length > 0 ? attachments : undefined,
      };

      const assistantMessageId = crypto.randomUUID();
      const assistantPlaceholder: ChatMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        model: selectedModel,
      };

      let targetId = activeChatId;
      let isFirstMessage = false;
      let historyForApi: ChatMessage[] = [];
      let modelToUse = selectedModel;
      let depthToUse = selectedReasoningDepth;

      if (!targetId) {
        isFirstMessage = true;
        targetId = crypto.randomUUID();
        const initialTitle =
          trimmed.split(/\s+/).slice(0, 6).join(' ').slice(0, 42) ||
          attachments[0]?.name ||
          'New Chat';

        const newConversation: Conversation = {
          id: targetId,
          title: initialTitle,
          messages: [userMessage, assistantPlaceholder],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          isPinned: false,
          isArchived: false,
          isLocked: false,
          model: modelToUse,
          reasoningDepth: depthToUse,
        };

        historyForApi = [userMessage];
        setConversations((prev) => [newConversation, ...prev]);
        setActiveChatId(targetId);
      } else {
        const existing = conversationsRef.current.find((c) => c.id === targetId);
        if (!existing) return;
        if (existing.isLocked) {
          showToast('Conversation is locked. Unlock it to send messages.');
          return;
        }
        isFirstMessage = existing.messages.length === 0;
        modelToUse = selectedModel;
        depthToUse = selectedReasoningDepth;
        historyForApi = [...existing.messages.filter((m) => !m.isError), userMessage];

        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  model: modelToUse,
                  reasoningDepth: depthToUse,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMessage, assistantPlaceholder],
                }
              : c
          )
        );
      }

      const finalChatId = targetId;

      if (isFirstMessage && trimmed) {
        void generateConversationTitle(trimmed).then((generatedTitle) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === finalChatId ? { ...c, title: generatedTitle } : c))
          );
        });
      }

      await streamReplyIntoConversation(
        finalChatId,
        historyForApi,
        assistantMessageId,
        modelToUse,
        depthToUse,
        options
      );
    },
    [activeChatId, selectedModel, selectedReasoningDepth, showToast, streamReplyIntoConversation]
  );

  const regenerateResponse = useCallback(
    async (assistantMessageId: string) => {
      if (!activeChat) return;
      if (activeChat.isLocked) {
        showToast('Conversation is locked. Unlock it to regenerate.');
        return;
      }
      const idx = activeChat.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;

      const precedingMessages = activeChat.messages.slice(0, idx).filter((m) => !m.isError);
      if (precedingMessages.length === 0) return;

      const newAssistantId = crypto.randomUUID();
      const replacement: ChatMessage = {
        id: newAssistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        model: selectedModel,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeChat.id
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...activeChat.messages.slice(0, idx), replacement],
              }
            : c
        )
      );

      await streamReplyIntoConversation(
        activeChat.id,
        precedingMessages,
        newAssistantId,
        selectedModel,
        selectedReasoningDepth
      );
    },
    [activeChat, selectedModel, selectedReasoningDepth, streamReplyIntoConversation]
  );

  const editAndResend = useCallback(
    async (userMessageId: string, newContent: string) => {
      if (!activeChat) return;
      if (activeChat.isLocked) {
        showToast('Conversation is locked. Unlock it to edit messages.');
        return;
      }
      const trimmed = newContent.trim();
      if (!trimmed) return;

      const idx = activeChat.messages.findIndex((m) => m.id === userMessageId);
      if (idx === -1) return;

      const originalMsg = activeChat.messages[idx];
      const updatedUserMsg: ChatMessage = {
        ...originalMsg,
        content: trimmed,
        createdAt: Date.now(),
      };

      const newAssistantId = crypto.randomUUID();
      const assistantPlaceholder: ChatMessage = {
        id: newAssistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        model: selectedModel,
      };

      const historyForApi = [
        ...activeChat.messages.slice(0, idx).filter((m) => !m.isError),
        updatedUserMsg,
      ];

      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeChat.id
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...activeChat.messages.slice(0, idx), updatedUserMsg, assistantPlaceholder],
              }
            : c
        )
      );

      await streamReplyIntoConversation(
        activeChat.id,
        historyForApi,
        newAssistantId,
        selectedModel,
        selectedReasoningDepth
      );
    },
    [activeChat, selectedModel, selectedReasoningDepth, streamReplyIntoConversation]
  );

  const setMessageFeedback = useCallback(
    (conversationId: string, messageId: string, feedback: 'up' | 'down' | null) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === messageId ? { ...m, feedback: m.feedback === feedback ? null : feedback } : m
            ),
          };
        })
      );
    },
    []
  );

  const updateSettings = useCallback((updates: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...updates };
      if (!next.saveHistory && prev.saveHistory) {
        persistence.saveConversations([]);
      }
      return next;
    });
  }, []);

  const updateProfile = useCallback(
    (updates: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarUrl' | 'roleTitle' | 'syncEnabled'>>) => {
      const updated = authService.updateProfile(updates);
      setProfile(updated);
      showToast('Profile updated');
    },
    [showToast]
  );

  const signIn = useCallback(
    (payload: { name: string; email: string; provider: AuthProvider }) => {
      const updated = authService.signIn(payload);
      setProfile(updated);
      setIsAuthenticated(true);
      setActiveModal(null);
      showToast(`Signed in as ${updated.name}`);
    },
    [showToast]
  );

  const signOut = useCallback(() => {
    authService.signOut();
    setIsAuthenticated(false);
    setActiveModal('auth');
    showToast('Signed out');
  }, [showToast]);

  const deleteAccount = useCallback(() => {
    abortControllerRef.current?.abort();
    setStreamingChatId(null);
    const freshProfile = authService.deleteAccount();
    setProfile(freshProfile);
    setConversations([]);
    setActiveChatId(null);
    setSettings(DEFAULT_SETTINGS);
    setIsAuthenticated(true);
    setActiveModal(null);
    showToast('Account data deleted and workspace reset');
  }, [showToast]);

  const value: BotContextValue = {
    conversations,
    activeConversations,
    archivedConversations,
    activeChat,
    activeChatId,
    streamingChatId,
    isStreaming: streamingChatId !== null && streamingChatId === activeChatId,
    selectedModel,
    selectedReasoningDepth,
    sidebarOpen,
    mobileDrawerOpen,
    activeModal,
    shareChatId,
    settingsTab,
    settings,
    profile,
    isAuthenticated,
    resolvedTheme,
    toastMessage,
    setSidebarOpen,
    setMobileDrawerOpen,
    openModal,
    openShareModal,
    closeModal,
    setSettingsTab,
    showToast,
    setSelectedModel,
    setSelectedReasoningDepth,
    createNewChat,
    selectChat,
    renameChat,
    togglePinChat,
    toggleLockChat,
    toggleArchiveChat,
    deleteChat,
    deleteAllChats,
    sendMessage,
    stopGenerating,
    regenerateResponse,
    editAndResend,
    setMessageFeedback,
    updateSettings,
    updateProfile,
    signIn,
    signOut,
    deleteAccount,
  };

  return <BotContext.Provider value={value}>{children}</BotContext.Provider>;
}

export function useBot(): BotContextValue {
  const ctx = useContext(BotContext);
  if (!ctx) {
    throw new Error('useBot must be used inside a BotProvider');
  }
  return ctx;
}
