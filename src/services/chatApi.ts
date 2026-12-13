import type {
  Attachment,
  BotModelId,
  ChatMessage,
  GeneratedMedia,
  GroundingSource,
  ReasoningDepth,
  UserSettings,
} from '../types/chat';

export interface StreamChatParams {
  messages: ChatMessage[];
  model: BotModelId;
  reasoningDepth: ReasoningDepth;
  webSearch?: boolean;
  settings: UserSettings;
  signal: AbortSignal;
  onChunk: (text: string) => void;
  onSources?: (sources: GroundingSource[]) => void;
}

export async function streamChatCompletion({
  messages,
  model,
  reasoningDepth,
  webSearch = false,
  settings,
  signal,
  onChunk,
  onSources,
}: StreamChatParams): Promise<void> {
  const payloadMessages = messages.map((msg) => ({
    role: msg.role,
    content: msg.content,
    attachments: msg.attachments?.map((att) => ({
      name: att.name,
      mimeType: att.mimeType,
      data: att.data,
      textContent: att.textContent,
    })),
  }));

  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: payloadMessages,
      model,
      reasoningDepth,
      webSearch,
      personalization: {
        customInstructions: settings.customInstructions,
        responseStyle: settings.responseStyle,
        language: settings.language,
      },
    }),
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson.error) errorMessage = errJson.error;
    } catch {
      // Ignore parse failure
    }
    throw new Error(errorMessage);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body is unavailable.');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const rawEvent of events) {
      const lines = rawEvent.split('\n');
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (!jsonStr) continue;
        const parsed = JSON.parse(jsonStr) as
          | { type: 'chunk'; text: string }
          | { type: 'sources'; sources: GroundingSource[] }
          | { type: 'done' }
          | { type: 'error'; error: string };

        if (parsed.type === 'chunk') {
          onChunk(parsed.text);
        } else if (parsed.type === 'sources' && onSources) {
          onSources(parsed.sources);
        } else if (parsed.type === 'error') {
          throw new Error(parsed.error || 'Failed to generate response.');
        }
      }
    }
  }
}

export async function generateMediaResponse({
  endpoint,
  prompt,
  attachments,
  signal,
}: {
  endpoint: '/api/chat/image' | '/api/chat/video';
  prompt: string;
  attachments?: Attachment[];
  signal: AbortSignal;
}): Promise<{ text: string; media: GeneratedMedia[] }> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      attachments: attachments?.map((att) => ({
        name: att.name,
        mimeType: att.mimeType,
        data: att.data,
        textContent: att.textContent,
      })),
    }),
    signal,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    text?: string;
    media?: GeneratedMedia[];
  };

  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }

  return {
    text: payload.text || '',
    media: Array.isArray(payload.media) ? payload.media : [],
  };
}

export async function generateConversationTitle(prompt: string): Promise<string> {
  try {
    const response = await fetch('/api/chat/title', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (!response.ok) {
      throw new Error('Title generation failed');
    }
    const data = (await response.json()) as { title?: string };
    return data.title?.trim() || prompt.slice(0, 42);
  } catch {
    const words = prompt.trim().split(/\s+/).slice(0, 6).join(' ');
    return words.length > 42 ? `${words.slice(0, 40)}…` : words || 'New Chat';
  }
}
