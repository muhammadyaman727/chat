export type BotModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export type ReasoningDepth = 'low' | 'balanced' | 'deep';

export type ThemeMode = 'light' | 'dark' | 'system';

export type FontSize = 'small' | 'medium' | 'large';

export type ResponseStyle = 'balanced' | 'concise' | 'detailed' | 'technical' | 'creative';

export type PromptCategory =
  | 'General Questions'
  | 'Programming'
  | 'Writing'
  | 'Technology'
  | 'Education'
  | 'Problem Solving';

export interface ModelOption {
  id: BotModelId;
  name: string;
  shortName: string;
  description: string;
  supportsReasoning: boolean;
}

export type ChatMode = 'chat' | 'image' | 'video';

export interface SendMessageOptions {
  mode?: ChatMode;
  webSearch?: boolean;
}

export interface GeneratedMedia {
  kind: 'image' | 'video';
  mimeType: string;
  data?: string;
  uri?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind?: 'image' | 'video' | 'pdf' | 'audio' | 'code' | 'document';
  data?: string; // base64 for binary multimodal files (images, videos, PDFs, audio)
  previewUrl?: string; // data URL for rendering image, video, or audio previews
  textContent?: string; // UTF-8 content for text/code files
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  generatedMedia?: GeneratedMedia[];
  sources?: GroundingSource[];
  model?: BotModelId;
  isError?: boolean;
  feedback?: 'up' | 'down' | null;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  isPinned: boolean;
  isArchived: boolean;
  isLocked?: boolean;
  model: BotModelId;
  reasoningDepth: ReasoningDepth;
}

export type AuthProvider = 'local' | 'google' | 'email';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  roleTitle: string;
  provider: AuthProvider;
  syncEnabled: boolean;
  createdAt: number;
  lastSignInAt?: number;
}

export interface UserSettings {
  theme: ThemeMode;
  language: string;
  fontSize: FontSize;
  customInstructions: string;
  responseStyle: ResponseStyle;
  defaultModel: BotModelId;
  defaultReasoningDepth: ReasoningDepth;
  saveHistory: boolean;
  soundNotifications: boolean;
  desktopNotifications: boolean;
  productUpdates: boolean;
}

export interface SuggestedPrompt {
  id: string;
  category: PromptCategory;
  title: string;
  subtitle: string;
  prompt: string;
}

export type ActiveModal =
  | null
  | 'search'
  | 'archived'
  | 'settings'
  | 'profile'
  | 'help'
  | 'auth'
  | 'share';

export type SettingsTab =
  | 'general'
  | 'personalization'
  | 'data'
  | 'notifications'
  | 'about';
