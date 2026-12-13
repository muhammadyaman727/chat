import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, type Content, type Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
const TITLE_GEMINI_MODEL = process.env.GEMINI_TITLE_MODEL?.trim() || 'gemini-3.5-flash-lite';
const IMAGE_GEMINI_MODEL = 'gemini-3.1-flash-lite-image';
const VIDEO_GEMINI_MODEL = 'gemini-omni-1.2-flash';

const THINKING_LEVEL_ENV_MAP: Record<string, ThinkingLevel> = {
  LOW: ThinkingLevel.LOW,
  MEDIUM: ThinkingLevel.MEDIUM,
  HIGH: ThinkingLevel.HIGH,
};
const DEFAULT_BALANCED_THINKING =
  THINKING_LEVEL_ENV_MAP[(process.env.GEMINI_THINKING_LEVEL || 'LOW').trim().toUpperCase()] ??
  ThinkingLevel.LOW;

const ALLOWED_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  DEFAULT_GEMINI_MODEL,
  TITLE_GEMINI_MODEL,
]);

interface IncomingAttachment {
  name: string;
  mimeType: string;
  data?: string;
  textContent?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

interface PersonalizationPayload {
  customInstructions?: string;
  responseStyle?: string;
  language?: string;
}

interface GroundingSource {
  title: string;
  uri: string;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey === 'YOUR_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(personalization?: PersonalizationPayload): string {
  const lines = [
    'You are CHAT, a helpful, clear, and thoughtful AI assistant.',
    'Use clean Markdown formatting when appropriate, and specify language tags on fenced code blocks.',
  ];

  if (personalization?.language && personalization.language !== 'English') {
    lines.push(`Respond in ${personalization.language} unless the user explicitly writes or asks for another language.`);
  }

  if (personalization?.responseStyle) {
    const styleMap: Record<string, string> = {
      balanced: 'Maintain a balanced, clear, and approachable tone.',
      concise: 'Be concise and direct. Keep explanations brief and focused on the key points.',
      detailed: 'Provide thorough, well-structured explanations with helpful context and examples.',
      technical: 'Use precise technical terminology and focus on implementation details and edge cases.',
      creative: 'Adopt an engaging, expressive, and imaginative writing style when appropriate.',
    };
    const stylePrompt = styleMap[personalization.responseStyle];
    if (stylePrompt) {
      lines.push(stylePrompt);
    }
  }

  if (personalization?.customInstructions?.trim()) {
    lines.push(`User custom instructions:\n${personalization.customInstructions.trim()}`);
  }

  return lines.join('\n\n');
}

function buildContents(messages: IncomingMessage[]): Content[] {
  return messages.map((msg) => {
    const parts: Part[] = [];
    const attachmentTexts: string[] = [];

    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments) {
        const isInlineBinary =
          att.data &&
          (att.mimeType?.startsWith('image/') ||
            att.mimeType?.startsWith('video/') ||
            att.mimeType === 'application/pdf' ||
            att.mimeType?.startsWith('audio/'));

        if (isInlineBinary) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.data!,
            },
          });
        } else if (att.textContent) {
          attachmentTexts.push(`[Attached file: ${att.name}]\n\`\`\`\n${att.textContent.slice(0, 24000)}\n\`\`\``);
        }
      }
    }

    const combinedText = [msg.content?.trim(), ...attachmentTexts].filter(Boolean).join('\n\n');
    if (combinedText) {
      parts.push({ text: combinedText });
    } else if (parts.length === 0) {
      parts.push({ text: ' ' });
    }

    return {
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });
}

interface ParsedErrorDetails {
  code?: number;
  status?: string;
  message: string;
}

function unwrapUpstreamError(err: unknown): ParsedErrorDetails {
  let rawMessage = err instanceof Error ? err.message : String(err);
  let code: number | undefined =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : typeof (err as { code?: unknown })?.code === 'number'
      ? (err as { code: number }).code
      : undefined;
  let statusText: string | undefined;

  for (let depth = 0; depth < 4; depth++) {
    const trimmed = rawMessage.trim();
    if (!trimmed.startsWith('{')) break;
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string };
        code?: number;
        status?: string;
        message?: string;
      };
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number') code = inner.code;
      if (typeof inner.status === 'string') statusText = inner.status;
      if (typeof inner.message === 'string' && inner.message.trim()) {
        rawMessage = inner.message;
        continue;
      }
      break;
    } catch {
      break;
    }
  }

  return {
    code,
    status: statusText,
    message: rawMessage.trim(),
  };
}

function isTransientUpstreamError(err: unknown): boolean {
  const details = unwrapUpstreamError(err);
  const combined = `${details.code ?? ''} ${details.status ?? ''} ${details.message}`.toUpperCase();
  return (
    details.code === 503 ||
    details.code === 500 ||
    details.code === 502 ||
    details.code === 504 ||
    details.code === 429 ||
    combined.includes('UNAVAILABLE') ||
    combined.includes('HIGH DEMAND') ||
    combined.includes('OVERLOADED') ||
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('INTERNAL') ||
    combined.includes('ECONNRESET') ||
    combined.includes('ETIMEDOUT') ||
    combined.includes('FETCH FAILED')
  );
}

async function sleepWithAbort(ms: number, isAborted: () => boolean): Promise<void> {
  const step = 100;
  let elapsed = 0;
  while (elapsed < ms && !isAborted()) {
    await new Promise((resolve) => setTimeout(resolve, Math.min(step, ms - elapsed)));
    elapsed += step;
  }
}

function formatApiError(err: unknown): { status: number; message: string } {
  const details = unwrapUpstreamError(err);
  const rawMessage = details.message;
  const upper = `${details.status ?? ''} ${rawMessage}`.toUpperCase();

  if (rawMessage === 'MISSING_API_KEY') {
    return {
      status: 503,
      message: 'Gemini API key is not configured. Please check your key in the Settings > Secrets panel.',
    };
  }
  if (
    details.code === 401 ||
    details.code === 403 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message: 'The Gemini API key appears invalid or lacks permission for this model. Please verify it in Settings > Secrets.',
    };
  }
  if (details.code === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Quota or rate limit exceeded. This feature may require a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (
    details.code === 503 ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('SERVICE UNAVAILABLE')
  ) {
    return {
      status: 503,
      message:
        'The selected model is currently experiencing high demand. Please retry in a few seconds or switch to CHAT Fast.',
    };
  }
  if (details.code === 404 || upper.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'The selected AI model is currently unavailable. Please switch models and try again.',
    };
  }
  return {
    status: details.code && details.code >= 400 && details.code < 600 ? details.code : 500,
    message: rawMessage || 'An unexpected error occurred while generating a response.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'bot-api' });
  });

  app.post('/api/chat/stream', async (req, res) => {
    const {
      messages,
      model = DEFAULT_GEMINI_MODEL,
      reasoningDepth = 'balanced',
      webSearch = false,
      personalization,
    } = req.body as {
      messages?: IncomingMessage[];
      model?: string;
      reasoningDepth?: 'low' | 'balanced' | 'deep';
      webSearch?: boolean;
      personalization?: PersonalizationPayload;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const selectedModel = ALLOWED_MODELS.has(model) ? model : DEFAULT_GEMINI_MODEL;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let aborted = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        aborted = true;
      }
    });

    try {
      const ai = getGenAIClient();
      const contents = buildContents(messages);
      const systemInstruction = buildSystemInstruction(personalization);

      const config: {
        systemInstruction: string;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
        tools?: Array<{ googleSearch: Record<string, never> }>;
      } = {
        systemInstruction,
      };

      if (selectedModel === 'gemini-4-hydrogen') {
        const levelMap: Record<string, ThinkingLevel> = {
          low: ThinkingLevel.LOW,
          balanced: DEFAULT_BALANCED_THINKING,
          deep: ThinkingLevel.HIGH,
        };
        config.thinkingConfig = {
          thinkingLevel: levelMap[reasoningDepth] ?? DEFAULT_BALANCED_THINKING,
        };
      } else if (selectedModel === 'gemini-3.5-flash-lite') {
        config.thinkingConfig = {
          thinkingLevel: ThinkingLevel.MINIMAL,
        };
      }

      if (webSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const maxAttempts = 3;
      let emittedAnyChunk = false;
      const seenUris = new Set<string>();
      const collectedSources: GroundingSource[] = [];

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (aborted) break;
        try {
          const stream = await ai.models.generateContentStream({
            model: selectedModel,
            contents,
            config,
          });

          for await (const chunk of stream) {
            if (aborted) break;
            const text = chunk.text;
            if (text) {
              emittedAnyChunk = true;
              res.write(`data: ${JSON.stringify({ type: 'chunk', text })}\n\n`);
            }

            const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
            if (Array.isArray(groundingChunks)) {
              let added = false;
              for (const gc of groundingChunks) {
                const uri = gc.web?.uri;
                if (uri && !seenUris.has(uri)) {
                  seenUris.add(uri);
                  collectedSources.push({
                    uri,
                    title: gc.web?.title || uri,
                  });
                  added = true;
                }
              }
              if (added) {
                res.write(`data: ${JSON.stringify({ type: 'sources', sources: collectedSources })}\n\n`);
              }
            }
          }
          break;
        } catch (attemptErr) {
          const canRetry =
            !aborted &&
            !emittedAnyChunk &&
            attempt < maxAttempts &&
            isTransientUpstreamError(attemptErr);

          if (!canRetry) {
            throw attemptErr;
          }

          const baseDelay = attempt === 1 ? 800 : 1800;
          const jitter = Math.floor(Math.random() * 350);
          await sleepWithAbort(baseDelay + jitter, () => aborted);
        }
      }

      if (!aborted) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      }
    } catch (err) {
      if (!aborted) {
        const formatted = formatApiError(err);
        res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message, status: formatted.status })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/chat/image', async (req, res) => {
    const { prompt, attachments } = req.body as {
      prompt?: string;
      attachments?: IncomingAttachment[];
    };

    const trimmedPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!trimmedPrompt && (!Array.isArray(attachments) || attachments.length === 0)) {
      res.status(400).json({ error: 'Please describe the image you want to create.' });
      return;
    }

    try {
      const ai = getGenAIClient();
      const parts: Part[] = [];

      if (Array.isArray(attachments)) {
        for (const att of attachments) {
          if (att.data && att.mimeType?.startsWith('image/')) {
            parts.push({
              inlineData: {
                mimeType: att.mimeType,
                data: att.data,
              },
            });
          }
        }
      }

      parts.push({ text: trimmedPrompt || 'Enhance or creatively reimagine the attached image.' });

      const response = await ai.models.generateContent({
        model: IMAGE_GEMINI_MODEL,
        contents: { parts },
      });

      const media: Array<{ kind: 'image'; mimeType: string; data: string }> = [];
      const textParts: string[] = [];

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          media.push({
            kind: 'image',
            mimeType: part.inlineData.mimeType ?? 'image/png',
            data: part.inlineData.data,
          });
        } else if (part.text) {
          textParts.push(part.text);
        }
      }

      if (media.length === 0 && textParts.length === 0) {
        res.status(502).json({ error: 'No image was returned by the model. Please try rephrasing your prompt.' });
        return;
      }

      res.json({
        text: textParts.join('\n').trim(),
        media,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/chat/video', async (req, res) => {
    const { prompt, attachments } = req.body as {
      prompt?: string;
      attachments?: IncomingAttachment[];
    };

    const trimmedPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!trimmedPrompt && (!Array.isArray(attachments) || attachments.length === 0)) {
      res.status(400).json({ error: 'Please describe the video you want to create.' });
      return;
    }

    try {
      const ai = getGenAIClient();
      const inputBlocks: Array<Record<string, unknown>> = [];

      if (Array.isArray(attachments)) {
        for (const att of attachments) {
          if (att.data && att.mimeType?.startsWith('image/')) {
            inputBlocks.push({
              type: 'image',
              mime_type: att.mimeType,
              data: att.data,
            });
          } else if (att.data && att.mimeType?.startsWith('video/')) {
            inputBlocks.push({
              type: 'video',
              mime_type: att.mimeType,
              data: att.data,
            });
          }
        }
      }

      const finalInput =
        inputBlocks.length > 0
          ? [
              ...inputBlocks,
              { type: 'text', text: trimmedPrompt || 'Animate this smoothly with natural cinematic motion.' },
            ]
          : trimmedPrompt;

      const interaction = await ai.interactions.create(
        {
          model: VIDEO_GEMINI_MODEL,
          input: finalInput as never,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: '16:9',
            resolution: '720p',
          } as never,
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      const media: Array<{ kind: 'video'; mimeType: string; data?: string; uri?: string }> = [];

      if (videoPart && (videoPart.data || videoPart.uri)) {
        media.push({
          kind: 'video',
          mimeType: videoPart.mime_type || 'video/mp4',
          data: videoPart.data ?? undefined,
          uri: videoPart.uri ?? undefined,
        });
      }

      if (media.length === 0) {
        res.status(502).json({
          error: interaction.output_text || 'No video was returned by the model. Please try again with a clearer prompt.',
        });
        return;
      }

      res.json({
        text: interaction.output_text?.trim() || '',
        media,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/chat/title', async (req, res) => {
    const { prompt } = req.body as { prompt?: string };
    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'Prompt string is required.' });
      return;
    }

    try {
      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: TITLE_GEMINI_MODEL,
        contents: `Generate a concise 3 to 5 word title for a chat starting with this message. Output ONLY the plain title with no quotes, punctuation at the end, or markdown:\n\n${prompt.slice(0, 600)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });
      const title = (response.text ?? '').replace(/^["']|["']$/g, '').trim();
      res.json({ title: title || prompt.slice(0, 42) });
    } catch {
      const fallback = prompt.trim().split(/\s+/).slice(0, 6).join(' ');
      res.json({ title: fallback.length > 42 ? `${fallback.slice(0, 40)}…` : fallback || 'New Chat' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHAT server running at http://localhost:${PORT}`);
  });
}

startServer();
