import React, { memo, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileAudio,
  FileCode2,
  FileText,
  Film,
  Globe,
  Pencil,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOT_MODELS } from '../../data/suggestedPrompts';
import type { ChatMessage } from '../../types/chat';
import { formatFileSize, formatMessageTime } from '../../utils/dateGroups';
import { BotLogo } from '../common/BotLogo';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageItemProps {
  message: ChatMessage;
  isStreaming: boolean;
  isLocked?: boolean;
  onRegenerate: () => void;
  onEditAndResend: (newContent: string) => void;
  onFeedback: (feedback: 'up' | 'down') => void;
}

export const MessageItem = memo(function MessageItem({
  message,
  isStreaming,
  isLocked = false,
  onRegenerate,
  onEditAndResend,
  onFeedback,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.content);

  useEffect(() => {
    return () => {
      if (isSpeaking && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeaking]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleToggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = message.content.replace(/[`*_#>-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanText) return;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="group flex flex-col items-end gap-1.5"
      >
        {isEditing ? (
          <div className="w-full max-w-2xl rounded-2xl border border-sky-500 bg-white dark:bg-[#2A2A2A] p-3.5 space-y-3">
            <textarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && editDraft.trim()) {
                  e.preventDefault();
                  onEditAndResend(editDraft.trim());
                  setIsEditing(false);
                }
              }}
              rows={3}
              aria-label="Edit message"
              className="w-full resize-none bg-transparent text-sm sm:text-[15px] text-neutral-950 dark:text-white focus:outline-none leading-relaxed"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditDraft(message.content);
                  setIsEditing(false);
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (editDraft.trim()) {
                    onEditAndResend(editDraft.trim());
                    setIsEditing(false);
                  }
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium bg-sky-500 hover:bg-sky-600 text-white transition-colors"
              >
                Save & Send
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-[88%] sm:max-w-[78%] space-y-2">
            {message.attachments && message.attachments.length > 0 && (
              <div className="flex flex-wrap justify-end gap-2">
                {message.attachments.map((att) => {
                  if (att.mimeType.startsWith('image/') && att.previewUrl) {
                    return (
                      <img
                        key={att.id}
                        src={att.previewUrl}
                        alt={att.name}
                        className="max-h-48 max-w-[220px] rounded-xl object-cover border border-neutral-200 dark:border-neutral-800"
                      />
                    );
                  }
                  if (att.mimeType.startsWith('video/') && att.previewUrl) {
                    return (
                      <video
                        key={att.id}
                        src={att.previewUrl}
                        controls
                        playsInline
                        className="max-h-48 max-w-[260px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-black"
                      />
                    );
                  }
                  const Icon =
                    att.kind === 'audio' || att.mimeType.startsWith('audio/')
                      ? FileAudio
                      : att.kind === 'video' || att.mimeType.startsWith('video/')
                      ? Film
                      : att.kind === 'code'
                      ? FileCode2
                      : FileText;
                  return (
                    <div
                      key={att.id}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-neutral-100"
                    >
                      <Icon className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span className="truncate max-w-[160px] font-medium">{att.name}</span>
                      <span className="text-neutral-500 shrink-0 tabular-nums">
                        {formatFileSize(att.size)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {message.content && (
              <div className="rounded-2xl bg-white/85 dark:bg-[#2C2C2C] border border-white/80 dark:border-neutral-700/50 text-neutral-950 dark:text-white px-4 py-2.5 bot-prose whitespace-pre-wrap break-words">
                {message.content}
              </div>
            )}
          </div>
        )}

        {!isEditing && (
          <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 mr-1 tabular-nums">
              {formatMessageTime(message.createdAt)}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy message"
              title="Copy"
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            {!isLocked && (
              <button
                type="button"
                onClick={() => {
                  setEditDraft(message.content);
                  setIsEditing(true);
                }}
                aria-label="Edit message"
                title="Edit"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </motion.div>
    );
  }

  const modelName =
    BOT_MODELS.find((m) => m.id === message.model)?.shortName ?? 'CHAT';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="group flex items-start gap-3 sm:gap-4"
    >
      <div className="mt-0.5 shrink-0">
        <BotLogo size={24} showWordmark={false} />
      </div>

      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 dark:text-neutral-500">
          <span className="font-display font-semibold text-neutral-800 dark:text-neutral-200">
            CHAT
          </span>
          <span aria-hidden="true">·</span>
          <span>{modelName}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatMessageTime(message.createdAt)}</span>
        </div>

        {message.isError ? (
          <div className="p-3.5 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{message.content}</p>
            </div>
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : isStreaming && !message.content && !(message.generatedMedia && message.generatedMedia.length > 0) ? (
          <div
            className="inline-flex items-center gap-2.5 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400"
            aria-label="CHAT is generating a response"
          >
            <span className="inline-flex items-center gap-[3px] h-4" aria-hidden="true">
              <span className="w-[3px] h-3.5 rounded-full bg-sky-500 bot-wave-bar" />
              <span className="w-[3px] h-4 rounded-full bg-sky-500 bot-wave-bar" />
              <span className="w-[3px] h-3 rounded-full bg-sky-500 bot-wave-bar" />
            </span>
            <span>Generating response...</span>
          </div>
        ) : (
          <div className="space-y-3">
            {message.content && (
              <div>
                <MarkdownRenderer content={message.content} />
                {isStreaming && (
                  <span
                    aria-hidden="true"
                    className="inline-block w-1.5 h-4 align-middle bg-sky-500 rounded-sm animate-pulse ml-1"
                  />
                )}
              </div>
            )}

            {message.generatedMedia && message.generatedMedia.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {message.generatedMedia.map((media, idx) => {
                  const src = media.data
                    ? `data:${media.mimeType};base64,${media.data}`
                    : media.uri || '';
                  if (!src) return null;

                  if (media.kind === 'video') {
                    return (
                      <div
                        key={idx}
                        className="relative rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-black max-w-md w-full"
                      >
                        <video
                          src={src}
                          controls
                          playsInline
                          className="w-full max-h-[360px] object-contain"
                        />
                        <a
                          href={src}
                          download={`chat-video-${idx + 1}.mp4`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white/90 hover:text-white bg-black/60 backdrop-blur-sm absolute top-2.5 right-2.5 rounded-lg"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </a>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={idx}
                      className="relative group/media rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#171717] max-w-md"
                    >
                      <img
                        src={src}
                        alt={`Generated image ${idx + 1}`}
                        className="w-full max-h-[420px] object-contain"
                      />
                      <a
                        href={src}
                        download={`chat-image-${idx + 1}.png`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-black/60 hover:bg-black/80 backdrop-blur-sm absolute top-2.5 right-2.5 rounded-lg opacity-90 sm:opacity-0 sm:group-hover/media:opacity-100 transition-opacity"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </a>
                    </div>
                  );
                })}
              </div>
            )}

            {message.sources && message.sources.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mr-1">
                  <Globe className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                  <span>Sources</span>
                </span>
                {message.sources.map((src, i) => (
                  <a
                    key={`${src.uri}-${i}`}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#2A2A2A] hover:border-sky-400 dark:hover:border-sky-500 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 transition-colors max-w-[220px]"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0 text-neutral-400" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {!isStreaming && !message.isError && message.content && (
          <div
            className={`flex items-center gap-1 pt-0.5 transition-opacity ${
              isSpeaking || message.feedback
                ? 'opacity-100'
                : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy response"
              title="Copy response"
              className="min-h-[32px] inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs text-neutral-600 hover:text-neutral-950 hover:bg-white/75 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleSpeak}
              aria-label={isSpeaking ? 'Stop reading aloud' : 'Read response aloud'}
              title={isSpeaking ? 'Stop reading' : 'Read aloud'}
              className={`min-h-[32px] inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs transition-colors ${
                isSpeaking
                  ? 'bg-sky-500 text-white'
                  : 'text-neutral-600 hover:text-neutral-950 hover:bg-white/75 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800'
              }`}
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Listen</span>
                </>
              )}
            </button>

            {!isLocked && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="Regenerate response"
                title="Regenerate response"
                className="min-h-[32px] inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs text-neutral-600 hover:text-neutral-950 hover:bg-white/75 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Regenerate</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onFeedback('up')}
              aria-label="Helpful response"
              aria-pressed={message.feedback === 'up'}
              title="Helpful"
              className={`min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg active:scale-95 transition-all ${
                message.feedback === 'up'
                  ? 'bg-sky-500 text-white'
                  : 'text-neutral-600 hover:text-neutral-950 hover:bg-white/75 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800'
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onFeedback('down')}
              aria-label="Needs improvement"
              aria-pressed={message.feedback === 'down'}
              title="Needs improvement"
              className={`min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg active:scale-95 transition-all ${
                message.feedback === 'down'
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 hover:text-neutral-950 hover:bg-white/75 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800'
              }`}
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
});
