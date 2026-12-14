import type { Conversation, UserProfile, UserSettings } from '../types/chat';

const STORAGE_KEYS = {
  CONVERSATIONS: 'bot_conversations_v1',
  SETTINGS: 'bot_settings_v1',
  PROFILE: 'bot_profile_v1',
  ACTIVE_CHAT_ID: 'bot_active_chat_v1',
  AUTH_SESSION: 'bot_auth_session_v1',
  AUTH_OWNER_UID: 'bot_auth_owner_uid_v1',
} as const;

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system',
  language: 'English',
  fontSize: 'medium',
  customInstructions: '',
  responseStyle: 'balanced',
  defaultModel: 'gemini-4-hydrogen',
  defaultReasoningDepth: 'balanced',
  saveHistory: true,
  soundNotifications: false,
  desktopNotifications: false,
  productUpdates: true,
};

export interface PersistenceRepository {
  loadConversations(): Conversation[];
  saveConversations(conversations: Conversation[]): void;
  loadSettings(): UserSettings;
  saveSettings(settings: UserSettings): void;
  loadProfile(): UserProfile | null;
  saveProfile(profile: UserProfile | null): void;
  loadActiveChatId(): string | null;
  saveActiveChatId(id: string | null): void;
  loadSessionActive(): boolean;
  saveSessionActive(active: boolean): void;
  loadOwnerUid(): string | null;
  saveOwnerUid(uid: string | null): void;
  clearAllData(): void;
  getStorageSummary(): { conversationsCount: number; messagesCount: number; approxKb: number };
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

class LocalStoragePersistenceRepository implements PersistenceRepository {
  loadConversations(): Conversation[] {
    if (typeof window === 'undefined') return [];
    const parsed = safeParse<Conversation[]>(localStorage.getItem(STORAGE_KEYS.CONVERSATIONS), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  saveConversations(conversations: Conversation[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
    } catch {
      // Trim older image base64 previews if localStorage approaches quota
      const trimmed = conversations.map((conv) => ({
        ...conv,
        messages: conv.messages.map((msg) => ({
          ...msg,
          attachments: msg.attachments?.map((att) => ({
            ...att,
            data: undefined,
            previewUrl: undefined,
          })),
          generatedMedia: msg.generatedMedia?.map((media) => ({
            ...media,
            data: undefined,
          })),
        })),
      }));
      try {
        localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(trimmed));
      } catch {
        // Ignore if storage is unavailable
      }
    }
  }

  loadSettings(): UserSettings {
    if (typeof window === 'undefined') return DEFAULT_SETTINGS;
    const saved = safeParse<Partial<UserSettings>>(localStorage.getItem(STORAGE_KEYS.SETTINGS), {});
    return { ...DEFAULT_SETTINGS, ...saved };
  }

  saveSettings(settings: UserSettings): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }

  loadProfile(): UserProfile | null {
    if (typeof window === 'undefined') return null;
    return safeParse<UserProfile | null>(localStorage.getItem(STORAGE_KEYS.PROFILE), null);
  }

  saveProfile(profile: UserProfile | null): void {
    if (typeof window === 'undefined') return;
    if (!profile) {
      localStorage.removeItem(STORAGE_KEYS.PROFILE);
    } else {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
    }
  }

  loadActiveChatId(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_CHAT_ID);
  }

  saveActiveChatId(id: string | null): void {
    if (typeof window === 'undefined') return;
    if (!id) {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_CHAT_ID);
    } else {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_CHAT_ID, id);
    }
  }

  loadSessionActive(): boolean {
    if (typeof window === 'undefined') return true;
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_SESSION);
    return raw === null ? true : raw === 'true';
  }

  saveSessionActive(active: boolean): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, String(active));
  }

  loadOwnerUid(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEYS.AUTH_OWNER_UID);
  }

  saveOwnerUid(uid: string | null): void {
    if (typeof window === 'undefined') return;
    if (!uid) {
      localStorage.removeItem(STORAGE_KEYS.AUTH_OWNER_UID);
    } else {
      localStorage.setItem(STORAGE_KEYS.AUTH_OWNER_UID, uid);
    }
  }

  clearAllData(): void {
    if (typeof window === 'undefined') return;
    Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  }

  getStorageSummary(): { conversationsCount: number; messagesCount: number; approxKb: number } {
    if (typeof window === 'undefined') {
      return { conversationsCount: 0, messagesCount: 0, approxKb: 0 };
    }
    const conversations = this.loadConversations();
    const messagesCount = conversations.reduce((acc, c) => acc + c.messages.length, 0);
    let totalBytes = 0;
    for (const key of Object.values(STORAGE_KEYS)) {
      const value = localStorage.getItem(key);
      if (value) totalBytes += value.length * 2;
    }
    return {
      conversationsCount: conversations.length,
      messagesCount,
      approxKb: Math.max(1, Math.round(totalBytes / 1024)),
    };
  }
}

export const persistence: PersistenceRepository = new LocalStoragePersistenceRepository();

export function exportConversationsAsJson(conversations: Conversation[]): void {
  const payload = {
    application: 'CHAT',
    exportedAt: new Date().toISOString(),
    totalConversations: conversations.length,
    conversations,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `bot-conversations-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportConversationAsMarkdown(conversation: Conversation): void {
  const lines: string[] = [
    `# ${conversation.title}`,
    `Created: ${new Date(conversation.createdAt).toLocaleString()}`,
    '',
  ];
  for (const msg of conversation.messages) {
    const speaker = msg.role === 'user' ? 'You' : 'CHAT';
    lines.push(`## ${speaker}`);
    lines.push(msg.content);
    lines.push('');
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const slug = conversation.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  triggerDownload(blob, `${slug || 'bot-chat'}.md`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
