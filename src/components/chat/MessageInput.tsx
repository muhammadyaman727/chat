import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  Check,
  FileAudio,
  FileCode2,
  FilePlus2,
  FileText,
  Film,
  Globe,
  Images,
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
  } = useBot();

  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [creationMode, setCreationMode] = useState<ChatMode>('chat');
  const [webSearch, setWebSearch] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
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
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium transition-colors shrink-0 whitespace-nowrap"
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
          : 'relative z-10 w-full px-3 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-transparent dark:bg-[#212121] shrink-0'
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
          className="group/composer relative p-[2px] rounded-[28px] transition-transform duration-200"
        >
          {/* Soft animated rainbow outer aura */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-[1px] rounded-[29px] rainbow-border-flow blur-[7px] transition-opacity duration-300 ${
              isDragging
                ? 'opacity-80'
                : 'opacity-35 group-hover/composer:opacity-55 group-focus-within/composer:opacity-75'
            }`}
          />
          {/* Crisp 2px animated rainbow border */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[28px] rainbow-border-flow"
          />

          <div
            className={`relative z-10 rounded-[26px] transition-colors duration-200 ${
              isDragging
                ? 'bg-sky-50 dark:bg-[#26323d]'
                : 'bg-white dark:bg-[#2F2F2F]'
            }`}
          >
          {/* Active Mode Indicator Strip */}
          <AnimatePresence>
            {(creationMode !== 'chat' || webSearch || isDeepThinking) && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="flex flex-wrap items-center gap-2 px-4 pt-3 overflow-hidden"
              >
                {creationMode === 'image' && (
                  <button
                    type="button"
                    onClick={() => setCreationMode('chat')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors"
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
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors"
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
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors"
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
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Deep thinking</span>
                    <X className="w-3 h-3 opacity-80" />
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Attachments Preview Bar */}
          <AnimatePresence>
            {attachments.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex flex-wrap gap-2 px-4 pt-3.5"
              >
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
                    <motion.div
                      key={att.id}
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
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
                        className="p-1 rounded-full text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Textarea */}
          <div className="px-4 pt-3.5 pb-1.5">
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
          <div className="flex items-center justify-between gap-2 px-3 pb-3">
            {/* Left Toolbar: "+" Menu */}
            <div ref={menuContainerRef} className="relative flex items-center gap-1.5">
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    aria-label="Attachment and mode options"
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute bottom-full left-0 mb-2.5 w-56 p-1.5 rounded-2xl bg-white dark:bg-[#2A2A2A] border border-neutral-200 dark:border-neutral-700 shadow-xl z-40 space-y-0.5 origin-bottom-left"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors"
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
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors"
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
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors"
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
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors"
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
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors"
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
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>Deep thinking</span>
                      </span>
                      {isDeepThinking && (
                        <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                aria-label="Add attachments or tools"
                aria-expanded={menuOpen}
                title="Add attachments"
                className={`relative w-9 h-9 inline-flex items-center justify-center rounded-full border transition-all duration-200 ${
                  menuOpen
                    ? 'border-sky-500 bg-sky-500 text-white shadow-[0_0_16px_rgba(14,165,233,0.45)]'
                    : 'border-sky-300/80 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:border-sky-500 hover:bg-sky-500 hover:text-white dark:hover:border-sky-400 dark:hover:bg-sky-500 dark:hover:text-white hover:shadow-[0_0_14px_rgba(14,165,233,0.4)]'
                }`}
              >
                <motion.span
                  aria-hidden="true"
                  animate={
                    menuOpen
                      ? { scale: 1.25, opacity: 0 }
                      : { scale: [1, 1.22, 1], opacity: [0.45, 0, 0.45] }
                  }
                  transition={
                    menuOpen
                      ? { duration: 0.2 }
                      : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
                  }
                  className="pointer-events-none absolute inset-0 rounded-full border border-sky-400/60 dark:border-sky-400/50"
                />
                <motion.span
                  animate={{ rotate: menuOpen ? 45 : 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  className="inline-flex items-center justify-center"
                >
                  <Plus className="w-[18px] h-[18px]" />
                </motion.span>
              </motion.button>

              <button
                type="button"
                onClick={() => {
                  setCreationMode('chat');
                  if (isFastMode) {
                    setSelectedModel('gemini-4-hydrogen');
                  } else {
                    setSelectedModel('gemini-3.5-flash-lite');
                  }
                  textareaRef.current?.focus();
                }}
                aria-pressed={isFastMode}
                title={isFastMode ? 'Instant Fast mode active — click for Standard' : 'Switch to instant Fast responses'}
                className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                  isFastMode
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'bg-sky-50/90 dark:bg-neutral-800/80 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-neutral-700 hover:bg-sky-100 dark:hover:bg-neutral-700'
                }`}
              >
                <Zap className={`w-3.5 h-3.5 shrink-0 ${isFastMode ? 'fill-current' : ''}`} />
                <span>Fast</span>
              </button>
            </div>

            {/* Right Toolbar: Keyboard hint + Voice + Send / Stop */}
            <div className="flex items-center gap-1.5">
              {text.trim().length > 0 && !isStreaming && (
                <span className="hidden md:inline text-[11px] text-neutral-400 dark:text-neutral-500 mr-1 whitespace-nowrap">
                  Enter to send
                </span>
              )}
              <motion.button
                type="button"
                onClick={toggleVoice}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={isListening}
                title={isListening ? 'Stop listening' : 'Voice input'}
                className={`w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors ${
                  isListening
                    ? 'bg-sky-500 text-white'
                    : 'text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-[18px] h-[18px]" />
                ) : (
                  <Mic className="w-[18px] h-[18px]" />
                )}
              </motion.button>

              {isStreaming ? (
                <motion.button
                  type="button"
                  onClick={onStop}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                  aria-label="Stop generating"
                  title="Stop generating"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  onClick={submit}
                  disabled={!canSend}
                  whileHover={canSend ? { scale: 1.06 } : undefined}
                  whileTap={canSend ? { scale: 0.92 } : undefined}
                  transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                  aria-label="Send message"
                  title="Send message"
                  className={`w-9 h-9 inline-flex items-center justify-center rounded-full text-white transition-colors ${
                    canSend
                      ? 'bg-sky-500 hover:bg-sky-600 shadow-sm'
                      : 'bg-sky-500/80 cursor-not-allowed'
                  }`}
                >
                  <ArrowUp className="w-[18px] h-[18px]" />
                </motion.button>
              )}
            </div>
          </div>
          </div>
        </div>

        <p className="mt-2.5 text-center text-xs font-medium text-black dark:text-white">
          CHAT Developed by{' '}
          <span className="font-bold text-sky-600 dark:text-sky-400">Muhammad Yaman</span>
        </p>
      </div>
    </div>
  );
}
