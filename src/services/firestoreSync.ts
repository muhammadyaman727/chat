import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  BotModelId,
  ChatMessage,
  Conversation,
  GroundingSource,
  ReasoningDepth,
  UserProfile,
  UserSettings,
} from '../types/chat';

import { consumePendingDisplayName, isCloudSyncEligibleUser, isPasswordAuthUser } from './auth';

const syncedConversationIds = new Set<string>();
const syncedMessageKeys = new Set<string>();
const ensuredUserIds = new Set<string>();

function getVerifiedUid(): string | null {
  const current = auth.currentUser;
  if (!current || !isCloudSyncEligibleUser(current)) return null;
  return current.uid;
}

function toMillis(val: unknown, fallback: number = Date.now()): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function sanitizeAvatarUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('data:')) return '';
  return url.slice(0, 2048);
}

function sanitizeTitle(title: string | undefined): string {
  const cleaned = (title || '').trim().slice(0, 160);
  return cleaned || 'New Chat';
}

function sanitizeModel(model: string | undefined): BotModelId {
  return model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';
}

function sanitizeDepth(depth: string | undefined): ReasoningDepth {
  if (depth === 'low' || depth === 'balanced' || depth === 'deep') return depth;
  return 'balanced';
}

function sanitizeFeedback(feedback: ChatMessage['feedback']): 'up' | 'down' | 'none' {
  if (feedback === 'up' || feedback === 'down') return feedback;
  return 'none';
}

function sanitizeAttachmentNames(attachments?: ChatMessage['attachments']): string[] {
  if (!attachments || attachments.length === 0) return [];
  return attachments
    .slice(0, 4)
    .map((a) => (a.name || 'Attachment').trim().slice(0, 200) || 'Attachment');
}

function sanitizeSources(sources?: GroundingSource[]): Array<{ title: string; uri: string }> {
  if (!sources || sources.length === 0) return [];
  return sources.slice(0, 10).map((s) => ({
    title: (s.title || 'Source').trim().slice(0, 200) || 'Source',
    uri: (s.uri || '').trim().slice(0, 512),
  }));
}

function buildUserAccountMutablePayload(profile: UserProfile, settings: UserSettings) {
  const safeName = (profile.name || 'CHAT User').trim().slice(0, 100) || 'CHAT User';
  const safeEmail = (profile.email || '').trim().slice(0, 160);
  const safeRole = (profile.roleTitle || 'Google Account').trim().slice(0, 80);
  const safeLang = (settings.language || 'English').trim().slice(0, 40) || 'English';

  return {
    name: safeName,
    email: safeEmail,
    avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
    roleTitle: safeRole,
    provider: profile.provider,
    theme: settings.theme,
    language: safeLang,
    fontSize: settings.fontSize,
    customInstructions: (settings.customInstructions || '').slice(0, 2000),
    responseStyle: settings.responseStyle,
    defaultModel: sanitizeModel(settings.defaultModel),
    defaultReasoningDepth: sanitizeDepth(settings.defaultReasoningDepth),
    saveHistory: Boolean(settings.saveHistory),
    soundNotifications: Boolean(settings.soundNotifications),
    desktopNotifications: Boolean(settings.desktopNotifications),
    productUpdates: Boolean(settings.productUpdates),
  };
}

export function resetSyncTracking(): void {
  syncedConversationIds.clear();
  syncedMessageKeys.clear();
  ensuredUserIds.clear();
}

export async function ensureAndLoadUserAccount(
  firebaseUser: User,
  fallbackSettings: UserSettings
): Promise<{ profile: UserProfile; settings: UserSettings }> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const isEmailAccount = isPasswordAuthUser(firebaseUser);
  const resolvedProvider = isEmailAccount ? 'email' : 'google';
  const authEmail = firebaseUser.email?.trim() || '';
  const pendingName = consumePendingDisplayName();
  const authDisplayName =
    pendingName ||
    firebaseUser.displayName?.trim() ||
    authEmail.split('@')[0] ||
    'CHAT User';
  const googleAvatar = firebaseUser.photoURL?.trim() || null;
  const authCreatedAt = firebaseUser.metadata.creationTime
    ? Date.parse(firebaseUser.metadata.creationTime) || Date.now()
    : Date.now();
  const authLastSignInAt = firebaseUser.metadata.lastSignInTime
    ? Date.parse(firebaseUser.metadata.lastSignInTime) || Date.now()
    : Date.now();

  if (!snap.exists()) {
    const newProfile: UserProfile = {
      id: uid,
      name: authDisplayName.slice(0, 100),
      email: authEmail.slice(0, 160),
      avatarUrl: googleAvatar,
      roleTitle: isEmailAccount ? 'Email Account' : 'Google Account',
      provider: resolvedProvider,
      syncEnabled: true,
      createdAt: authCreatedAt,
      lastSignInAt: authLastSignInAt,
    };
    const payload = {
      uid,
      ...buildUserAccountMutablePayload(newProfile, fallbackSettings),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(userRef, payload);
      ensuredUserIds.add(uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    return { profile: newProfile, settings: fallbackSettings };
  }

  ensuredUserIds.add(uid);
  const data = snap.data();

  const mergedProfile: UserProfile = {
    id: uid,
    name:
      pendingName
        ? pendingName
        : typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : authDisplayName,
    email:
      typeof data.email === 'string' && data.email.trim()
        ? data.email.trim()
        : authEmail,
    avatarUrl:
      typeof data.avatarUrl === 'string' && data.avatarUrl.trim()
        ? data.avatarUrl.trim()
        : googleAvatar,
    roleTitle:
      typeof data.roleTitle === 'string'
        ? data.roleTitle
        : isEmailAccount
        ? 'Email Account'
        : 'Google Account',
    provider:
      data.provider === 'google' || data.provider === 'email'
        ? data.provider
        : resolvedProvider,
    syncEnabled: true,
    createdAt: toMillis(data.createdAt, authCreatedAt),
    lastSignInAt: authLastSignInAt,
  };

  const mergedSettings: UserSettings = {
    theme:
      data.theme === 'light' || data.theme === 'dark' || data.theme === 'system'
        ? data.theme
        : fallbackSettings.theme,
    language:
      typeof data.language === 'string' && data.language.trim()
        ? data.language
        : fallbackSettings.language,
    fontSize:
      data.fontSize === 'small' || data.fontSize === 'medium' || data.fontSize === 'large'
        ? data.fontSize
        : fallbackSettings.fontSize,
    customInstructions:
      typeof data.customInstructions === 'string'
        ? data.customInstructions
        : fallbackSettings.customInstructions,
    responseStyle:
      data.responseStyle === 'balanced' ||
      data.responseStyle === 'concise' ||
      data.responseStyle === 'detailed' ||
      data.responseStyle === 'technical' ||
      data.responseStyle === 'creative'
        ? data.responseStyle
        : fallbackSettings.responseStyle,
    defaultModel: sanitizeModel(data.defaultModel),
    defaultReasoningDepth: sanitizeDepth(data.defaultReasoningDepth),
    saveHistory:
      typeof data.saveHistory === 'boolean'
        ? data.saveHistory
        : fallbackSettings.saveHistory,
    soundNotifications:
      typeof data.soundNotifications === 'boolean'
        ? data.soundNotifications
        : fallbackSettings.soundNotifications,
    desktopNotifications:
      typeof data.desktopNotifications === 'boolean'
        ? data.desktopNotifications
        : fallbackSettings.desktopNotifications,
    productUpdates:
      typeof data.productUpdates === 'boolean'
        ? data.productUpdates
        : fallbackSettings.productUpdates,
  };

  // Sync fresh Google photoURL/email or updated display name if Firestore lacked/changed it
  if (
    (pendingName && data.name !== pendingName) ||
    (!data.avatarUrl && googleAvatar) ||
    (!data.email && authEmail)
  ) {
    try {
      await updateDoc(userRef, {
        ...buildUserAccountMutablePayload(mergedProfile, mergedSettings),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }

  return { profile: mergedProfile, settings: mergedSettings };
}

export async function syncUserAccountUpdate(
  profile: UserProfile,
  settings: UserSettings
): Promise<void> {
  const uid = getVerifiedUid();
  if (!uid) return;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    if (!ensuredUserIds.has(uid)) {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid,
          ...buildUserAccountMutablePayload(profile, settings),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ensuredUserIds.add(uid);
        return;
      }
      ensuredUserIds.add(uid);
    }

    await updateDoc(userRef, {
      ...buildUserAccountMutablePayload(profile, settings),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function loadMessagesForConversation(
  uid: string,
  conversationId: string
): Promise<ChatMessage[]> {
  const messagesPath = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const loaded: ChatMessage[] = snap.docs.map((d) => {
      const data = d.data();
      syncedMessageKeys.add(`${conversationId}:${d.id}`);
      const attachmentNames = Array.isArray(data.attachmentNames)
        ? data.attachmentNames.filter((n): n is string => typeof n === 'string')
        : [];
      const sources = Array.isArray(data.sources)
        ? data.sources
            .filter(
              (s): s is { title: string; uri: string } =>
                Boolean(s) && typeof s.title === 'string' && typeof s.uri === 'string'
            )
        : undefined;

      return {
        id: d.id,
        role: data.role === 'user' ? 'user' : 'assistant',
        content: typeof data.content === 'string' ? data.content : '',
        createdAt: toMillis(data.createdAt),
        model: data.model ? sanitizeModel(data.model) : undefined,
        isError: Boolean(data.isError),
        feedback: data.feedback === 'up' || data.feedback === 'down' ? data.feedback : null,
        attachments:
          attachmentNames.length > 0
            ? attachmentNames.map((name, idx) => ({
                id: `${d.id}_att_${idx}`,
                name,
                mimeType: 'application/octet-stream',
                size: 0,
                kind: 'document' as const,
              }))
            : undefined,
        sources: sources && sources.length > 0 ? sources : undefined,
      };
    });

    loaded.sort((a, b) => a.createdAt - b.createdAt);
    return loaded;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, messagesPath);
  }
}

export async function loadUserConversations(uid: string): Promise<Conversation[]> {
  const convPath = `users/${uid}/conversations`;
  let convDocs;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    convDocs = snap.docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, convPath);
  }

  const baseConversations: Conversation[] = convDocs.map((d) => {
    const data = d.data();
    syncedConversationIds.add(d.id);
    return {
      id: d.id,
      title: sanitizeTitle(typeof data.title === 'string' ? data.title : undefined),
      messages: [],
      createdAt: toMillis(data.createdAt),
      updatedAt: toMillis(data.updatedAt),
      isPinned: Boolean(data.isPinned),
      isArchived: Boolean(data.isArchived),
      isLocked: Boolean(data.isLocked),
      model: sanitizeModel(typeof data.model === 'string' ? data.model : undefined),
      reasoningDepth: sanitizeDepth(
        typeof data.reasoningDepth === 'string' ? data.reasoningDepth : undefined
      ),
    };
  });

  baseConversations.sort((a, b) => b.updatedAt - a.updatedAt);

  // Hydrate messages for top 20 most recent conversations immediately
  const toHydrate = baseConversations.slice(0, 20);
  const messageLists = await Promise.all(
    toHydrate.map((c) => loadMessagesForConversation(uid, c.id))
  );
  toHydrate.forEach((conv, idx) => {
    conv.messages = messageLists[idx];
  });

  return baseConversations;
}

export async function syncConversationCreateOrUpdate(
  conversation: Conversation,
  messagesToUpsert: ChatMessage[] = []
): Promise<void> {
  const uid = getVerifiedUid();
  if (!uid) return;

  const convPath = `users/${uid}/conversations/${conversation.id}`;
  const convRef = doc(db, 'users', uid, 'conversations', conversation.id);

  try {
    let convExists = syncedConversationIds.has(conversation.id);
    if (!convExists) {
      const snap = await getDoc(convRef);
      convExists = snap.exists();
      if (convExists) {
        syncedConversationIds.add(conversation.id);
      }
    }

    const batch = writeBatch(db);
    const messageCount = Math.max(0, Math.min(50000, Math.trunc(conversation.messages.length)));

    if (!convExists) {
      batch.set(convRef, {
        id: conversation.id,
        ownerId: uid,
        title: sanitizeTitle(conversation.title),
        isPinned: Boolean(conversation.isPinned),
        isArchived: Boolean(conversation.isArchived),
        isLocked: Boolean(conversation.isLocked),
        model: sanitizeModel(conversation.model),
        reasoningDepth: sanitizeDepth(conversation.reasoningDepth),
        messageCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (!conversation.isLocked) {
      batch.update(convRef, {
        title: sanitizeTitle(conversation.title),
        isPinned: Boolean(conversation.isPinned),
        isArchived: Boolean(conversation.isArchived),
        isLocked: Boolean(conversation.isLocked),
        model: sanitizeModel(conversation.model),
        reasoningDepth: sanitizeDepth(conversation.reasoningDepth),
        messageCount,
        updatedAt: serverTimestamp(),
      });
    }

    for (const msg of messagesToUpsert) {
      const msgKey = `${conversation.id}:${msg.id}`;
      const msgRef = doc(db, 'users', uid, 'conversations', conversation.id, 'messages', msg.id);
      let msgExists = syncedMessageKeys.has(msgKey);
      if (!msgExists && convExists) {
        const snap = await getDoc(msgRef);
        msgExists = snap.exists();
        if (msgExists) syncedMessageKeys.add(msgKey);
      }

      if (!msgExists) {
        batch.set(msgRef, {
          id: msg.id,
          ownerId: uid,
          conversationId: conversation.id,
          role: msg.role,
          content: (msg.content || '').slice(0, 40000),
          model: (msg.model || '').slice(0, 64),
          isError: Boolean(msg.isError),
          feedback: sanitizeFeedback(msg.feedback),
          attachmentNames: sanitizeAttachmentNames(msg.attachments),
          sources: sanitizeSources(msg.sources),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(msgRef, {
          content: (msg.content || '').slice(0, 40000),
          model: (msg.model || '').slice(0, 64),
          isError: Boolean(msg.isError),
          feedback: sanitizeFeedback(msg.feedback),
          sources: sanitizeSources(msg.sources),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    syncedConversationIds.add(conversation.id);
    for (const msg of messagesToUpsert) {
      syncedMessageKeys.add(`${conversation.id}:${msg.id}`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }
}

export async function syncConversationMetadataUpdate(
  conversationId: string,
  updates: Partial<{
    title: string;
    isPinned: boolean;
    isArchived: boolean;
    isLocked: boolean;
    model: BotModelId;
    reasoningDepth: ReasoningDepth;
    messageCount: number;
  }>,
  lockOnly: boolean = false
): Promise<void> {
  const uid = getVerifiedUid();
  if (!uid) return;
  const convPath = `users/${uid}/conversations/${conversationId}`;
  const convRef = doc(db, 'users', uid, 'conversations', conversationId);

  try {
    if (!syncedConversationIds.has(conversationId)) {
      const snap = await getDoc(convRef);
      if (!snap.exists()) return;
      syncedConversationIds.add(conversationId);
    }

    if (lockOnly && typeof updates.isLocked === 'boolean') {
      await updateDoc(convRef, {
        isLocked: updates.isLocked,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) payload.title = sanitizeTitle(updates.title);
    if (updates.isPinned !== undefined) payload.isPinned = Boolean(updates.isPinned);
    if (updates.isArchived !== undefined) payload.isArchived = Boolean(updates.isArchived);
    if (updates.isLocked !== undefined) payload.isLocked = Boolean(updates.isLocked);
    if (updates.model !== undefined) payload.model = sanitizeModel(updates.model);
    if (updates.reasoningDepth !== undefined) {
      payload.reasoningDepth = sanitizeDepth(updates.reasoningDepth);
    }
    if (updates.messageCount !== undefined) {
      payload.messageCount = Math.max(0, Math.min(50000, Math.trunc(updates.messageCount)));
    }

    await updateDoc(convRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, convPath);
  }
}

export async function syncMessageFeedback(
  conversationId: string,
  messageId: string,
  feedback: 'up' | 'down' | null
): Promise<void> {
  const uid = getVerifiedUid();
  if (!uid) return;
  const msgPath = `users/${uid}/conversations/${conversationId}/messages/${messageId}`;
  const msgRef = doc(db, 'users', uid, 'conversations', conversationId, 'messages', messageId);

  try {
    const snap = await getDoc(msgRef);
    if (!snap.exists()) return;
    await updateDoc(msgRef, {
      feedback: sanitizeFeedback(feedback),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, msgPath);
  }
}

export async function syncDeleteMessages(
  conversationId: string,
  messageIds: string[]
): Promise<void> {
  const uid = getVerifiedUid();
  if (!uid || messageIds.length === 0) return;
  const path = `users/${uid}/conversations/${conversationId}/messages`;

  try {
    const batch = writeBatch(db);
    for (const msgId of messageIds) {
      const key = `${conversationId}:${msgId}`;
      batch.delete(doc(db, 'users', uid, 'conversations', conversationId, 'messages', msgId));
      syncedMessageKeys.delete(key);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncDeleteConversation(conversationId: string): Promise<void> {
  const uid = getVerifiedUid();
  if (!uid) return;
  const convPath = `users/${uid}/conversations/${conversationId}`;

  try {
    const msgsQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const msgsSnap = await getDocs(msgsQuery);
    const batch = writeBatch(db);
    for (const d of msgsSnap.docs) {
      batch.delete(d.ref);
      syncedMessageKeys.delete(`${conversationId}:${d.id}`);
    }
    batch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await batch.commit();
    syncedConversationIds.delete(conversationId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}

export async function syncDeleteAllConversations(conversationIds: string[]): Promise<void> {
  const uid = getVerifiedUid();
  if (!uid) return;
  for (const convId of conversationIds) {
    await syncDeleteConversation(convId);
  }
}

export async function syncDeleteUserAccount(uid: string): Promise<void> {
  const convPath = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data();
      if (data.isLocked) {
        await updateDoc(d.ref, { isLocked: false, updatedAt: serverTimestamp() });
      }
      await syncDeleteConversation(d.id);
    }
    await deleteDoc(doc(db, 'users', uid));
    resetSyncTracking();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}
