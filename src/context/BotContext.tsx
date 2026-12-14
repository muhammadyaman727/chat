import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authPersistenceReady } from '../firebase';
import {
  authService,
  createDefaultProfile,
  getFirebaseAuthErrorMessage,
  isCloudSyncEligibleUser,
} from '../services/auth';
import { generateConversationTitle, generateMediaResponse, streamChatCompletion } from '../services/chatApi';
import {
  ensureAndLoadUserAccount,
  loadMessagesForConversation,
  loadUserConversations,
  resetSyncTracking,
  syncConversationCreateOrUpdate,
  syncConversationMetadataUpdate,
  syncDeleteAllConversations,
  syncDeleteConversation,
  syncDeleteMessages,
  syncDeleteUserAccount,
  syncMessageFeedback,
  syncUserAccountUpdate,
} from '../services/firestoreSync';
import { DEFAULT_SETTINGS, persistence } from '../services/persistence';
import type {
  ActiveModal,
  Attachment,
  BotModelId,
  ChatMessage,
  Conversation,
  GroundingSource,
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
  authReady: boolean;
  authLoading: boolean;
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
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (email: string, password: string, fullName?: string) => Promise<void>;
  signInWithEmail: (email: string, password: string, fullName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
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
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [fatalSyncError, setFatalSyncError] = useState<Error | null>(null);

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
  const firebaseUserRef = useRef<User | null>(null);
  const authSyncRunRef = useRef<number>(0);
  const hydratedChatIdsRef = useRef<Set<string>>(new Set());

  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const activeChatIdRef = useRef(activeChatId);
  activeChatIdRef.current = activeChatId;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const runCloudSync = useCallback((task: () => Promise<void>) => {
    const fbUser = firebaseUserRef.current;
    if (!fbUser || !isCloudSyncEligibleUser(fbUser)) return;
    void task().catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('"operationType"') &&
        (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('quota'))
      ) {
        setFatalSyncError(err instanceof Error ? err : new Error(msg));
      } else {
        console.error('Firestore sync error:', err);
      }
    });
  }, []);

  // Subscribe to Firebase Auth state changes once
  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | null = null;

    void authPersistenceReady.finally(() => {
      if (!isMounted) return;
      unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
        if (!isMounted) return;
        const runId = ++authSyncRunRef.current;

        if (fbUser) {
          setAuthLoading(true);
          try {
            const prevOwnerUid = persistence.loadOwnerUid();
            const guestConversations = prevOwnerUid === null ? conversationsRef.current : [];
            if (prevOwnerUid && prevOwnerUid !== fbUser.uid) {
              setConversations([]);
              setActiveChatId(null);
              persistence.saveConversations([]);
              persistence.saveActiveChatId(null);
            }
            persistence.saveOwnerUid(fbUser.uid);

            if (!isCloudSyncEligibleUser(fbUser)) {
              firebaseUserRef.current = null;
              const unverifiedProfile: UserProfile = {
                id: fbUser.uid,
                name: fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'CHAT User',
                email: fbUser.email?.trim() || '',
                avatarUrl: fbUser.photoURL?.trim() || null,
                roleTitle: 'Google Account',
                provider: 'google',
                syncEnabled: false,
                createdAt: fbUser.metadata.creationTime
                  ? Date.parse(fbUser.metadata.creationTime) || Date.now()
                  : Date.now(),
                lastSignInAt: fbUser.metadata.lastSignInTime
                  ? Date.parse(fbUser.metadata.lastSignInTime) || Date.now()
                  : Date.now(),
              };
              persistence.saveProfile(unverifiedProfile);
              persistence.saveSessionActive(true);
              setProfile(unverifiedProfile);
              setIsAuthenticated(true);
              showToastRef.current('Signed in. Verify your Google email to enable cloud sync.');
              return;
            }

            const { profile: cloudProfile, settings: cloudSettings } =
              await ensureAndLoadUserAccount(fbUser, settingsRef.current);

            if (!isMounted || authSyncRunRef.current !== runId) return;
            firebaseUserRef.current = fbUser;

            persistence.saveProfile(cloudProfile);
            persistence.saveSessionActive(true);
            setProfile(cloudProfile);
            setSettings(cloudSettings);
            setSelectedModelState(cloudSettings.defaultModel);
            setSelectedReasoningDepthState(cloudSettings.defaultReasoningDepth);

            let finalConversations: Conversation[] = [];
            if (cloudSettings.saveHistory) {
              const cloudConversations = await loadUserConversations(fbUser.uid);
              if (!isMounted || authSyncRunRef.current !== runId) return;

              if (cloudConversations.length === 0 && guestConversations.length > 0) {
                // Migrate initial local guest chats on first Google sign-in
                finalConversations = guestConversations;
                for (const conv of guestConversations.slice(0, 15)) {
                  await syncConversationCreateOrUpdate(conv, conv.messages);
                }
              } else {
                finalConversations = cloudConversations;
              }
            }

            if (!isMounted || authSyncRunRef.current !== runId) return;

            hydratedChatIdsRef.current = new Set(
              finalConversations.slice(0, 20).map((c) => c.id)
            );
            setConversations(finalConversations);
            setActiveChatId((prevId) =>
              finalConversations.some((c) => c.id === prevId && !c.isArchived) ? prevId : null
            );
            setIsAuthenticated(true);
          } catch (err) {
            if (!isMounted || authSyncRunRef.current !== runId) return;
            const msg = err instanceof Error ? err.message : String(err);
            if (msg.includes('"operationType"')) {
              setFatalSyncError(err instanceof Error ? err : new Error(msg));
            } else {
              showToastRef.current(getFirebaseAuthErrorMessage(err));
            }
          } finally {
            if (isMounted && authSyncRunRef.current === runId) {
              setAuthLoading(false);
              setAuthReady(true);
            }
          }
        } else {
          firebaseUserRef.current = null;
          resetSyncTracking();
          hydratedChatIdsRef.current.clear();
          const prevOwnerUid = persistence.loadOwnerUid();
          if (prevOwnerUid !== null) {
            persistence.saveOwnerUid(null);
            persistence.saveConversations([]);
            persistence.saveActiveChatId(null);
            const freshLocal = createDefaultProfile();
            persistence.saveProfile(freshLocal);
            setProfile(freshLocal);
            setConversations([]);
            setActiveChatId(null);
          }
          persistence.saveSessionActive(false);
          setIsAuthenticated(false);
          setAuthLoading(false);
          setAuthReady(true);
        }
      });
    });

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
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

  // Persist conversations locally when saveHistory is enabled (defer heavy JSON stringify until streaming settles)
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
        const target = conversationsRef.current.find((c) => c.id === activeChatId);
        setConversations((prev) =>
          prev.map((c) => (c.id === activeChatId ? { ...c, model } : c))
        );
        if (target && !target.isLocked && settingsRef.current.saveHistory) {
          runCloudSync(() => syncConversationMetadataUpdate(activeChatId, { model }));
        }
      }
    },
    [activeChatId, runCloudSync]
  );

  const setSelectedReasoningDepth = useCallback(
    (depth: ReasoningDepth) => {
      setSelectedReasoningDepthState(depth);
      if (activeChatId) {
        const target = conversationsRef.current.find((c) => c.id === activeChatId);
        setConversations((prev) =>
          prev.map((c) => (c.id === activeChatId ? { ...c, reasoningDepth: depth } : c))
        );
        if (target && !target.isLocked && settingsRef.current.saveHistory) {
          runCloudSync(() =>
            syncConversationMetadataUpdate(activeChatId, { reasoningDepth: depth })
          );
        }
      }
    },
    [activeChatId, runCloudSync]
  );

  const createNewChat = useCallback(() => {
    setActiveChatId(null);
    setSelectedModelState(settingsRef.current.defaultModel);
    setSelectedReasoningDepthState(settingsRef.current.defaultReasoningDepth);
    setMobileDrawerOpen(false);
  }, []);

  const selectChat = useCallback(
    (id: string) => {
      const target = conversationsRef.current.find((c) => c.id === id);
      if (target) {
        setActiveChatId(id);
        setSelectedModelState(target.model);
        setSelectedReasoningDepthState(target.reasoningDepth);
        if (target.isArchived) {
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, isArchived: false } : c))
          );
          if (!target.isLocked && settingsRef.current.saveHistory) {
            runCloudSync(() =>
              syncConversationMetadataUpdate(id, { isArchived: false })
            );
          }
        }
        const uid = firebaseUserRef.current?.uid;
        if (
          uid &&
          isCloudSyncEligibleUser(firebaseUserRef.current) &&
          !hydratedChatIdsRef.current.has(id)
        ) {
          hydratedChatIdsRef.current.add(id);
          runCloudSync(async () => {
            const loadedMsgs = await loadMessagesForConversation(uid, id);
            setConversations((prev) =>
              prev.map((c) => (c.id === id ? { ...c, messages: loadedMsgs } : c))
            );
          });
        }
      }
      setMobileDrawerOpen(false);
    },
    [runCloudSync]
  );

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
      if (settingsRef.current.saveHistory) {
        runCloudSync(() => syncConversationMetadataUpdate(id, { title: trimmed }));
      }
      showToast('Conversation renamed');
    },
    [runCloudSync, showToast]
  );

  const togglePinChat = useCallback(
    (id: string) => {
      const target = conversationsRef.current.find((c) => c.id === id);
      let nowPinned = false;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          nowPinned = !c.isPinned;
          return { ...c, isPinned: nowPinned };
        })
      );
      if (target && !target.isLocked && settingsRef.current.saveHistory) {
        runCloudSync(() => syncConversationMetadataUpdate(id, { isPinned: !target.isPinned }));
      }
      showToast(nowPinned ? 'Conversation pinned' : 'Conversation unpinned');
    },
    [runCloudSync, showToast]
  );

  const toggleLockChat = useCallback(
    (id: string) => {
      const target = conversationsRef.current.find((c) => c.id === id);
      let nowLocked = false;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          nowLocked = !c.isLocked;
          return { ...c, isLocked: nowLocked };
        })
      );
      if (target && settingsRef.current.saveHistory) {
        runCloudSync(() =>
          syncConversationMetadataUpdate(id, { isLocked: !target.isLocked }, true)
        );
      }
      showToast(nowLocked ? 'Conversation locked' : 'Conversation unlocked');
    },
    [runCloudSync, showToast]
  );

  const toggleArchiveChat = useCallback(
    (id: string) => {
      const target = conversationsRef.current.find((c) => c.id === id);
      let nowArchived = false;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          nowArchived = !c.isArchived;
          return { ...c, isArchived: nowArchived, isPinned: nowArchived ? false : c.isPinned };
        })
      );
      if (target && !target.isLocked && settingsRef.current.saveHistory) {
        const nextArchived = !target.isArchived;
        runCloudSync(() =>
          syncConversationMetadataUpdate(id, {
            isArchived: nextArchived,
            isPinned: nextArchived ? false : target.isPinned,
          })
        );
      }
      if (activeChatId === id && nowArchived) {
        setActiveChatId(null);
      }
      showToast(nowArchived ? 'Conversation archived' : 'Conversation restored');
    },
    [activeChatId, runCloudSync, showToast]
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
      if (settingsRef.current.saveHistory) {
        runCloudSync(() => syncDeleteConversation(id));
      }
      showToast('Conversation deleted');
    },
    [activeChatId, runCloudSync, showToast]
  );

  const deleteAllChats = useCallback(() => {
    abortControllerRef.current?.abort();
    setStreamingChatId(null);
    const unlockedIds = conversationsRef.current
      .filter((c) => !c.isLocked)
      .map((c) => c.id);
    setConversations([]);
    setActiveChatId(null);
    persistence.saveConversations([]);
    if (unlockedIds.length > 0) {
      runCloudSync(() => syncDeleteAllConversations(unlockedIds));
    }
    showToast('All conversations cleared');
  }, [runCloudSync, showToast]);

  const stopGenerating = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreamingChatId(null);
  }, []);

  const streamReplyIntoConversation = useCallback(
    async (
      conversationSnapshot: Conversation,
      historyForApi: ChatMessage[],
      assistantPlaceholder: ChatMessage,
      model: BotModelId,
      reasoningDepth: ReasoningDepth,
      options?: SendMessageOptions
    ) => {
      const conversationId = conversationSnapshot.id;
      const assistantMessageId = assistantPlaceholder.id;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setStreamingChatId(conversationId);

      let finalContent = '';
      let finalSources: GroundingSource[] | undefined;
      let finalIsError = false;

      try {
        if (options?.mode === 'image' || options?.mode === 'video') {
          const latestUser = [...historyForApi].reverse().find((m) => m.role === 'user');
          const result = await generateMediaResponse({
            endpoint: options.mode === 'image' ? '/api/chat/image' : '/api/chat/video',
            prompt: latestUser?.content ?? '',
            attachments: latestUser?.attachments,
            signal: controller.signal,
          });

          finalContent =
            result.text || (options.mode === 'image' ? 'Created image:' : 'Created video:');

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
                        content: finalContent,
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
                finalContent += chunkText;
                pendingText += chunkText;
                if (rafId === null) {
                  rafId = window.requestAnimationFrame(flushPendingText);
                }
              },
              onSources: (sources) => {
                finalSources = sources;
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
        finalIsError = true;
        const message = err instanceof Error ? err.message : 'Unable to reach CHAT right now.';
        finalContent = finalContent ? `${finalContent}\n\n${message}` : message;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== conversationId) return c;
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.id === assistantMessageId
                  ? {
                      ...m,
                      content: finalContent,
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

        if (settingsRef.current.saveHistory) {
          const latestConv =
            conversationsRef.current.find((c) => c.id === conversationId) ?? conversationSnapshot;
          const completedAssistant: ChatMessage = {
            ...assistantPlaceholder,
            content: finalContent,
            sources: finalSources,
            isError: finalIsError,
          };
          runCloudSync(() =>
            syncConversationCreateOrUpdate(latestConv, [completedAssistant])
          );
        }
      }
    },
    [runCloudSync]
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
      const modelToUse = selectedModel;
      const depthToUse = selectedReasoningDepth;
      let conversationSnapshot: Conversation;

      if (!targetId) {
        isFirstMessage = true;
        targetId = crypto.randomUUID();
        hydratedChatIdsRef.current.add(targetId);
        const initialTitle =
          trimmed.split(/\s+/).slice(0, 6).join(' ').slice(0, 42) ||
          attachments[0]?.name ||
          'New Chat';

        conversationSnapshot = {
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
        setConversations((prev) => [conversationSnapshot, ...prev]);
        setActiveChatId(targetId);
      } else {
        const existing = conversationsRef.current.find((c) => c.id === targetId);
        if (!existing) return;
        if (existing.isLocked) {
          showToast('Conversation is locked. Unlock it to send messages.');
          return;
        }
        isFirstMessage = existing.messages.length === 0;
        historyForApi = [...existing.messages.filter((m) => !m.isError), userMessage];
        conversationSnapshot = {
          ...existing,
          model: modelToUse,
          reasoningDepth: depthToUse,
          updatedAt: Date.now(),
          messages: [...existing.messages, userMessage, assistantPlaceholder],
        };

        setConversations((prev) =>
          prev.map((c) => (c.id === targetId ? conversationSnapshot : c))
        );
      }

      const finalChatId = targetId;

      if (settingsRef.current.saveHistory) {
        runCloudSync(() => syncConversationCreateOrUpdate(conversationSnapshot, [userMessage]));
      }

      if (isFirstMessage && trimmed) {
        void generateConversationTitle(trimmed).then((generatedTitle) => {
          setConversations((prev) =>
            prev.map((c) => (c.id === finalChatId ? { ...c, title: generatedTitle } : c))
          );
          if (settingsRef.current.saveHistory) {
            runCloudSync(() =>
              syncConversationMetadataUpdate(finalChatId, { title: generatedTitle })
            );
          }
        });
      }

      await streamReplyIntoConversation(
        conversationSnapshot,
        historyForApi,
        assistantPlaceholder,
        modelToUse,
        depthToUse,
        options
      );
    },
    [
      activeChatId,
      runCloudSync,
      selectedModel,
      selectedReasoningDepth,
      showToast,
      streamReplyIntoConversation,
    ]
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

      const removedMessageIds = activeChat.messages.slice(idx).map((m) => m.id);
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

      const updatedSnapshot: Conversation = {
        ...activeChat,
        updatedAt: Date.now(),
        messages: [...activeChat.messages.slice(0, idx), replacement],
      };

      setConversations((prev) =>
        prev.map((c) => (c.id === activeChat.id ? updatedSnapshot : c))
      );

      if (settingsRef.current.saveHistory && removedMessageIds.length > 0) {
        runCloudSync(() => syncDeleteMessages(activeChat.id, removedMessageIds));
      }

      await streamReplyIntoConversation(
        updatedSnapshot,
        precedingMessages,
        replacement,
        selectedModel,
        selectedReasoningDepth
      );
    },
    [
      activeChat,
      runCloudSync,
      selectedModel,
      selectedReasoningDepth,
      showToast,
      streamReplyIntoConversation,
    ]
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

      const removedTailIds = activeChat.messages.slice(idx + 1).map((m) => m.id);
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

      const updatedSnapshot: Conversation = {
        ...activeChat,
        updatedAt: Date.now(),
        messages: [...activeChat.messages.slice(0, idx), updatedUserMsg, assistantPlaceholder],
      };

      setConversations((prev) =>
        prev.map((c) => (c.id === activeChat.id ? updatedSnapshot : c))
      );

      if (settingsRef.current.saveHistory) {
        runCloudSync(async () => {
          if (removedTailIds.length > 0) {
            await syncDeleteMessages(activeChat.id, removedTailIds);
          }
          await syncConversationCreateOrUpdate(updatedSnapshot, [updatedUserMsg]);
        });
      }

      await streamReplyIntoConversation(
        updatedSnapshot,
        historyForApi,
        assistantPlaceholder,
        selectedModel,
        selectedReasoningDepth
      );
    },
    [
      activeChat,
      runCloudSync,
      selectedModel,
      selectedReasoningDepth,
      showToast,
      streamReplyIntoConversation,
    ]
  );

  const setMessageFeedback = useCallback(
    (conversationId: string, messageId: string, feedback: 'up' | 'down' | null) => {
      let nextFeedback: 'up' | 'down' | null = null;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          return {
            ...c,
            messages: c.messages.map((m) => {
              if (m.id !== messageId) return m;
              nextFeedback = m.feedback === feedback ? null : feedback;
              return { ...m, feedback: nextFeedback };
            }),
          };
        })
      );
      const target = conversationsRef.current.find((c) => c.id === conversationId);
      if (target && !target.isLocked && settingsRef.current.saveHistory) {
        runCloudSync(() => syncMessageFeedback(conversationId, messageId, nextFeedback));
      }
    },
    [runCloudSync]
  );

  const updateSettings = useCallback(
    (updates: Partial<UserSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...updates };
        if (!next.saveHistory && prev.saveHistory) {
          persistence.saveConversations([]);
        }
        runCloudSync(() => syncUserAccountUpdate(profileRef.current, next));
        return next;
      });
    },
    [runCloudSync]
  );

  const updateProfile = useCallback(
    (
      updates: Partial<
        Pick<UserProfile, 'name' | 'email' | 'avatarUrl' | 'roleTitle' | 'syncEnabled'>
      >
    ) => {
      const updated = authService.updateProfile(updates);
      setProfile(updated);
      runCloudSync(() => syncUserAccountUpdate(updated, settingsRef.current));
      showToast('Profile updated');
    },
    [runCloudSync, showToast]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      await authService.signInWithGoogle();
      setActiveModal(null);
      showToast('Signed in with Google');
    } catch (err) {
      const msg = getFirebaseAuthErrorMessage(err, 'google');
      throw new Error(msg);
    } finally {
      setAuthLoading(false);
    }
  }, [showToast]);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName?: string) => {
      setAuthLoading(true);
      try {
        await authService.signUpWithEmail(email, password, fullName);
        setActiveModal(null);
        showToast('Account created and signed in');
      } catch (err) {
        const msg = getFirebaseAuthErrorMessage(err, 'email');
        throw new Error(msg);
      } finally {
        setAuthLoading(false);
      }
    },
    [showToast]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string, fullName?: string) => {
      setAuthLoading(true);
      try {
        await authService.signInWithEmail(email, password, fullName);
        setActiveModal(null);
        showToast('Signed in');
      } catch (err) {
        const msg = getFirebaseAuthErrorMessage(err, 'email');
        throw new Error(msg);
      } finally {
        setAuthLoading(false);
      }
    },
    [showToast]
  );

  const signOut = useCallback(async () => {
    try {
      await authService.signOut();
      setActiveModal(null);
      showToast('Signed out');
    } catch (err) {
      showToast(getFirebaseAuthErrorMessage(err));
    }
  }, [showToast]);

  const deleteAccount = useCallback(async () => {
    abortControllerRef.current?.abort();
    setStreamingChatId(null);
    const fbUser = firebaseUserRef.current;
    if (fbUser && isCloudSyncEligibleUser(fbUser)) {
      try {
        await syncDeleteUserAccount(fbUser.uid);
      } catch (err) {
        showToast(getFirebaseAuthErrorMessage(err));
        return;
      }
    }
    const freshProfile = await authService.deleteAccount();
    setProfile(freshProfile);
    setConversations([]);
    setActiveChatId(null);
    setSettings(DEFAULT_SETTINGS);
    setIsAuthenticated(false);
    setActiveModal(null);
    showToast('Account data deleted and workspace reset');
  }, [showToast]);

  if (fatalSyncError) {
    throw fatalSyncError;
  }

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
    authReady,
    authLoading,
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
    signInWithGoogle,
    signUpWithEmail,
    signInWithEmail,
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
