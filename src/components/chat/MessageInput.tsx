import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronUp,
  FileAudio,
  FileCode2,
  FilePlus2,
  FileText,
  Film,
  Gauge,
  Globe,
  Images,
  Layers,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Plus,
  Sparkles,
  Square,
  Unlock,
  Video,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useBot } from '../../context/BotContext';
import { useSpeechInput } from '../../hooks/useSpeechInput';
import type { Attachment, ChatMode, SendMessageOptions } from '../../types/chat';
import { formatFileSize } from '../../utils/dateGroups';
import { GoogleGlyph } from '../common/GoogleGlyph';

interface MessageInputProps {
  isStreaming: boolean;
  isLocked?: boolean;
  centered?: boolean;
  onUnlock?: () => void;
  onSend: (content: string, attachments: Attachment[], options?: SendMessageOptions) => void;
  onStop: () => void;
}

const MAX_ATTACHMENT_COUNT = 4;
const MAX_FILE_BYTES = 12 * 1024 * 1024;

const CODE_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'html',
  'css',
  'scss',
  'sql',
  'java',
  'go',
  'rs',
  'c',
  'cpp',
  'h',
  'hpp',
  'sh',
  'bash',
  'rb',
  'php',
  'swift',
  'kt',
  'yaml',
  'yml',
  'toml',
  'ini',
  'xml',
]);

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read text file.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(file);
  });
}

export function MessageInput({
  isStreaming,
  isLocked = false,
  centered = false,
  onUnlock,
  onSend,
  onStop,
}: MessageInputProps) {
  const {
    selectedModel,
    setSelectedModel,
    selectedReasoningDepth,
    setSelectedReasoningDepth,
    sidebarOpen,
    isAuthenticated,
    authReady,
    authLoading,
    signInWithGoogle,
    showToast,
  } = useBot();

  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [creationMode, setCreationMode] = useState<ChatMode>('chat');
  const [webSearch, setWebSearch] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const modeMenuContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isListening,
    error: speechError,
    clearError: clearSpeechError,
    toggle: toggleVoice,
    stop: stopVoice,
  } = useSpeechInput((transcript) => {
    setText((prev) => (prev ? `${prev.trimEnd()} ${transcript}` : transcript));
  });

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!modeMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (modeMenuContainerRef.current && !modeMenuContainerRef.current.contains(e.target as Node)) {
        setModeMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [modeMenuOpen]);

  useEffect(() => {
    const onSlashFocus = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      e.preventDefault();
      textareaRef.current?.focus();
    };
    window.addEventListener('keydown', onSlashFocus);
    return () => window.removeEventListener('keydown', onSlashFocus);
  }, []);

  if (isLocked) {
    return (
      <div className="relative z-10 w-full px-3 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-transparent dark:bg-[#212121] shrink-0">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 bg-white dark:bg-[#2A2A2A]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-neutral-200/80 dark:bg-neutral-800 flex items-center justify-center shrink-0 text-neutral-700 dark:text-neutral-200">
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                  This conversation is locked
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Unlock it to send new messages, edit prompts, or delete this thread.
                </p>
              </div>
            </div>
            {onUnlock && (
              <button
                type="button"
                onClick={onUnlock}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium shrink-0 whitespace-nowrap"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Unlock Chat</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const processFiles = async (files: File[]) => {
    setFileError(null);
    if (files.length === 0) return;

    if (attachments.length + files.length > MAX_ATTACHMENT_COUNT) {
      setFileError(`You can attach up to ${MAX_ATTACHMENT_COUNT} files per message.`);
      return;
    }

    const nextAttachments: Attachment[] = [];
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        setFileError(`${file.name} exceeds the 12 MB limit.`);
        continue;
      }

      const ext = getExtension(file.name);
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');
      const isPdf = file.type === 'application/pdf' || ext === 'pdf';
      const isAudio = file.type.startsWith('audio/');

      if (isImage) {
        const dataUrl = await readFileAsDataUrl(file);
        const base64 = dataUrl.split(',')[1] ?? '';
        nextAttachments.push({
          id: crypto.randomUUID(),
          name: file.name || `image-${Date.now()}.png`,
          mimeType: file.type || 'image/png',
          size: file.size,
          kind: 'image',
          data: base64,
          previewUrl: dataUrl,
        });
      } else if (isVideo) {
        const dataUrl = await readFileAsDataUrl(file);
        const base64 = dataUrl.split(',')[1] ?? '';
        nextAttachments.push({
          id: crypto.randomUUID(),
          name: file.name || `video-${Date.now()}.mp4`,
          mimeType: file.type || 'video/mp4',
          size: file.size,
          kind: 'video',
          data: base64,
          previewUrl: dataUrl,
        });
      } else if (isPdf) {
        const dataUrl = await readFileAsDataUrl(file);
        const base64 = dataUrl.split(',')[1] ?? '';
        nextAttachments.push({
          id: crypto.randomUUID(),
          name: file.name,
          mimeType: 'application/pdf',
          size: file.size,
          kind: 'pdf',
          data: base64,
        });
      } else if (isAudio) {
        const dataUrl = await readFileAsDataUrl(file);
        const base64 = dataUrl.split(',')[1] ?? '';
        nextAttachments.push({
          id: crypto.randomUUID(),
          name: file.name,
          mimeType: file.type || 'audio/mpeg',
          size: file.size,
          kind: 'audio',
          data: base64,
        });
      } else {
        const textContent = await readFileAsText(file);
        const inferredKind: Attachment['kind'] = CODE_EXTENSIONS.has(ext) ? 'code' : 'document';
        nextAttachments.push({
          id: crypto.randomUUID(),
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          kind: inferredKind,
          textContent,
        });
      }
    }

    if (nextAttachments.length > 0) {
      setAttachments((prev) => [...prev, ...nextAttachments]);
    }
  };

  const handleInputFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    await processFiles(files);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const mediaFiles: File[] = [];
    for (const item of items) {
      if (item.kind === 'file' && (item.type.startsWith('image/') || item.type.startsWith('video/'))) {
        const file = item.getAsFile();
        if (file) mediaFiles.push(file);
      }
    }
    if (mediaFiles.length > 0) {
      e.preventDefault();
      await processFiles(mediaFiles);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !isStreaming;

  const submit = () => {
    if (!canSend) return;
    if (isListening) stopVoice();
    onSend(text, attachments, {
      mode: creationMode,
      webSearch,
    });
    setText('');
    setAttachments([]);
    setFileError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const isFastMode = selectedModel === 'gemini-3.5-flash-lite';

  const isDeepThinking =
    creationMode === 'chat' &&
    selectedModel === 'gemini-4-hydrogen' &&
    selectedReasoningDepth === 'deep';

  type ResponseModeId = 'standard' | 'quick' | 'deep' | 'fast';

  const activeResponseMode: ResponseModeId = isFastMode
    ? 'fast'
    : selectedReasoningDepth === 'low'
    ? 'quick'
    : selectedReasoningDepth === 'deep'
    ? 'deep'
    : 'standard';

  const responseModes: Array<{
    id: ResponseModeId;
    label: string;
    Icon: typeof Layers;
  }> = [
    {
      id: 'standard',
      label: 'Standard',
      Icon: Layers,
    },
    {
      id: 'quick',
      label: 'Quick',
      Icon: Gauge,
    },
    {
      id: 'deep',
      label: 'Deep',
      Icon: Sparkles,
    },
    {
      id: 'fast',
      label: 'Fast',
      Icon: Zap,
    },
  ];

  const currentModeOption =
    responseModes.find((m) => m.id === activeResponseMode) ?? responseModes[0];
  const CurrentModeIcon = currentModeOption.Icon;

  const selectResponseMode = (modeId: ResponseModeId) => {
    setCreationMode('chat');
    if (modeId === 'fast') {
      setSelectedModel('gemini-3.5-flash-lite');
    } else if (modeId === 'quick') {
      setSelectedModel('gemini-4-hydrogen');
      setSelectedReasoningDepth('low');
    } else if (modeId === 'deep') {
      setSelectedModel('gemini-4-hydrogen');
      setSelectedReasoningDepth('deep');
    } else {
      setSelectedModel('gemini-4-hydrogen');
      setSelectedReasoningDepth('balanced');
    }
    setModeMenuOpen(false);
    textareaRef.current?.focus();
  };

  const errorBanner = fileError || speechError;

  const placeholder = isDragging
    ? 'Drop files or media here...'
    : isListening
    ? 'Listening...'
    : creationMode === 'image'
    ? 'Describe the image you want to create...'
    : creationMode === 'video'
    ? 'Describe the video you want to create...'
    : webSearch
    ? 'Ask anything with web search...'
    : 'Ask anything...';

  return (
    <div
      className={
        centered
          ? 'relative z-10 w-full shrink-0'
          : 'relative z-10 w-full px-3 sm:px-6 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-transparent dark:bg-[#212121] shrink-0'
      }
    >
      <div className="max-w-3xl mx-auto">
        {errorBanner && (
          <div className="mb-2 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => {
                setFileError(null);
                clearSpeechError();
              }}
              aria-label="Dismiss error"
              className="p-1 hover:opacity-80"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Hidden File & Media Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.txt,.md,.csv,.json,.xml,.log,.ts,.tsx,.js,.jsx,.py,.html,.css,.scss,.sql,.java,.go,.rs,.c,.cpp,.h,.sh,.yaml,.yml,.toml,.ini,application/pdf,text/plain,text/csv,application/json"
          onChange={handleInputFileChange}
          className="hidden"
        />
        <input
          ref={mediaInputRef}
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          onChange={handleInputFileChange}
          className="hidden"
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDragging(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const files = Array.from(e.dataTransfer.files ?? []);
            if (files.length > 0) {
              void processFiles(files);
            }
          }}
          className={`relative rounded-[26px] border ${
            isDragging
              ? 'border-sky-400 bg-sky-50 dark:border-sky-500 dark:bg-[#26323d]'
              : 'border-neutral-200/90 dark:border-neutral-700/80 bg-white dark:bg-[#2A2A2A]'
          }`}
        >
          {/* Active Mode Indicator Strip */}
          {(creationMode !== 'chat' || webSearch || isDeepThinking) && (
            <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
              {creationMode === 'image' && (
                <button
                  type="button"
                  onClick={() => setCreationMode('chat')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Create image</span>
                  <X className="w-3 h-3 opacity-80" />
                </button>
              )}

              {creationMode === 'video' && (
                <button
                  type="button"
                  onClick={() => setCreationMode('chat')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Create video</span>
                  <X className="w-3 h-3 opacity-80" />
                </button>
              )}

              {webSearch && (
                <button
                  type="button"
                  onClick={() => setWebSearch(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Search</span>
                  <X className="w-3 h-3 opacity-80" />
                </button>
              )}

              {isDeepThinking && (
                <button
                  type="button"
                  onClick={() => setSelectedReasoningDepth('balanced')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Deep thinking</span>
                  <X className="w-3 h-3 opacity-80" />
                </button>
              )}
            </div>
          )}

          {/* Attachments Preview Bar */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-4 pt-3.5">
              {attachments.map((att) => {
                const ChipIcon =
                  att.kind === 'video'
                    ? Film
                    : att.kind === 'audio'
                    ? FileAudio
                    : att.kind === 'code'
                    ? FileCode2
                    : FileText;

                return (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 pl-2 pr-1.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 max-w-[230px]"
                  >
                    {att.kind === 'image' && att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-neutral-200/80 dark:bg-neutral-800 flex items-center justify-center shrink-0">
                        <ChipIcon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {att.name}
                      </p>
                      <p className="text-[10px] text-neutral-500 tabular-nums">
                        {formatFileSize(att.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="p-1 rounded-full text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Textarea */}
          <div className="px-4 pt-3 pb-1">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onPaste={handlePaste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              placeholder={placeholder}
              aria-label="Message CHAT"
              className="w-full max-h-[180px] resize-none bg-transparent text-[15px] text-neutral-950 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none leading-relaxed"
            />
          </div>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-between gap-2 px-3 pb-2.5">
            {/* Left Toolbar: "+" Menu */}
            <div ref={menuContainerRef} className="relative flex items-center gap-1">
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Attachment and mode options"
                  className="absolute bottom-full left-0 mb-2.5 w-56 p-1.5 rounded-2xl bg-white dark:bg-[#2A2A2A] border border-neutral-200 dark:border-neutral-700 shadow-xl z-40 space-y-0.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                  >
                    <FilePlus2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Add file</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      mediaInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                  >
                    <Images className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Add media</span>
                  </button>

                  <div className="my-1 border-t border-neutral-100 dark:border-neutral-800" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCreationMode((prev) => (prev === 'image' ? 'chat' : 'image'));
                      setWebSearch(false);
                      setMenuOpen(false);
                      textareaRef.current?.focus();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Wand2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Create image</span>
                    </span>
                    {creationMode === 'image' && (
                      <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCreationMode((prev) => (prev === 'video' ? 'chat' : 'video'));
                      setWebSearch(false);
                      setMenuOpen(false);
                      textareaRef.current?.focus();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Video className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Create video</span>
                    </span>
                    {creationMode === 'video' && (
                      <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setWebSearch((prev) => !prev);
                      setCreationMode('chat');
                      setMenuOpen(false);
                      textareaRef.current?.focus();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Search</span>
                    </span>
                    {webSearch && (
                      <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setCreationMode('chat');
                      if (isDeepThinking) {
                        setSelectedReasoningDepth('balanced');
                      } else {
                        setSelectedModel('gemini-4-hydrogen');
                        setSelectedReasoningDepth('deep');
                      }
                      setMenuOpen(false);
                      textareaRef.current?.focus();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Deep thinking</span>
                    </span>
                    {isDeepThinking && (
                      <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    )}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setModeMenuOpen(false);
                  setMenuOpen((prev) => !prev);
                }}
                aria-label="Add attachments or tools"
                aria-expanded={menuOpen}
                title="Add attachments"
                className={`w-8 h-8 inline-flex items-center justify-center rounded-full ${
                  menuOpen
                    ? 'bg-sky-500 text-white'
                    : 'text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800'
                }`}
              >
                {menuOpen ? (
                  <X className="w-[17px] h-[17px]" />
                ) : (
                  <Plus className="w-[17px] h-[17px]" />
                )}
              </button>

              <div ref={modeMenuContainerRef} className="relative">
                {modeMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Select response mode"
                    className="absolute bottom-full left-0 mb-2.5 w-44 p-1.5 rounded-2xl bg-white dark:bg-[#2A2A2A] border border-neutral-200 dark:border-neutral-700 shadow-xl z-40 space-y-0.5"
                  >
                    {responseModes.map((option) => {
                      const isSelected = option.id === activeResponseMode;
                      const OptionIcon = option.Icon;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => selectResponseMode(option.id)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left ${
                            isSelected
                              ? 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300'
                              : 'text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <OptionIcon
                              className={`w-4 h-4 shrink-0 ${
                                isSelected
                                  ? 'text-sky-600 dark:text-sky-400'
                                  : 'text-neutral-500 dark:text-neutral-400'
                              }`}
                            />
                            <span className="text-sm font-medium leading-tight">
                              {option.label}
                            </span>
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setModeMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={modeMenuOpen}
                  aria-haspopup="listbox"
                  title={`Mode: ${currentModeOption.label}`}
                  className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 ${
                    modeMenuOpen || activeResponseMode !== 'standard'
                      ? 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300'
                      : 'text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800'
                  }`}
                >
                  <CurrentModeIcon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      activeResponseMode === 'fast' ? 'fill-current' : ''
                    }`}
                  />
                  <span>{currentModeOption.label}</span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 shrink-0 ${
                      modeMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Right Toolbar: Voice + Send / Stop */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleVoice}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={isListening}
                title={isListening ? 'Stop listening' : 'Voice input'}
                className={`w-8 h-8 inline-flex items-center justify-center rounded-full ${
                  isListening
                    ? 'bg-sky-500 text-white'
                    : 'text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-[17px] h-[17px]" />
                ) : (
                  <Mic className="w-[17px] h-[17px]" />
                )}
              </button>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label="Stop generating"
                  title="Stop generating"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
                >
                  <Square className="w-3 h-3 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submit}
                  disabled={!canSend}
                  aria-label="Send message"
                  title="Send message"
                  className={`w-8 h-8 inline-flex items-center justify-center rounded-full text-white ${
                    canSend
                      ? 'bg-sky-500 hover:bg-sky-600'
                      : 'bg-sky-500/40 cursor-not-allowed'
                  }`}
                >
                  <ArrowUp className="w-[17px] h-[17px]" />
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] text-neutral-500 dark:text-neutral-400">
          CHAT Developed by{' '}
          <span className="font-medium text-sky-600 dark:text-sky-400">Muhammad Yaman</span>
        </p>

        {authReady && !isAuthenticated && (
          <div className={`mt-2.5 flex justify-center ${sidebarOpen ? 'md:hidden' : ''}`}>
            <button
              type="button"
              disabled={googleBusy || authLoading}
              onClick={() => {
                if (googleBusy || authLoading) return;
                setGoogleBusy(true);
                void signInWithGoogle()
                  .catch((err) => {
                    showToast(err instanceof Error ? err.message : 'Unable to sign in with Google.');
                  })
                  .finally(() => setGoogleBusy(false));
              }}
              className="min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-xl bg-white/95 hover:bg-white dark:bg-[#242424] dark:hover:bg-[#2C2C2C] border border-neutral-200/80 hover:border-sky-300/90 dark:border-neutral-700/80 dark:hover:border-sky-500/40 shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_14px_rgba(14,165,233,0.12)] text-xs font-medium text-neutral-900 dark:text-white whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {googleBusy || authLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500 shrink-0" />
              ) : (
                <GoogleGlyph className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{googleBusy || authLoading ? 'Connecting...' : 'Continue with Google'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
