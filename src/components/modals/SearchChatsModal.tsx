import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDownUp,
  CornerDownLeft,
  Lock,
  MessageSquare,
  Pin,
  Search,
  X,
} from 'lucide-react';
import { useBot } from '../../context/BotContext';
import type { Conversation } from '../../types/chat';
import { formatShortDate } from '../../utils/dateGroups';
import { Modal } from '../common/Modal';

type SearchScope = 'all' | 'active' | 'pinned' | 'archived';
type SortMode = 'relevant' | 'recent';

interface ScoredResult {
  conversation: Conversation;
  score: number;
  matchCount: number;
  titleMatched: boolean;
  matchedRole: 'user' | 'assistant' | null;
  snippet: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countOccurrences(haystackLower: string, terms: string[]): number {
  let total = 0;
  for (const term of terms) {
    if (!term) continue;
    let idx = haystackLower.indexOf(term);
    while (idx !== -1) {
      total += 1;
      idx = haystackLower.indexOf(term, idx + term.length);
    }
  }
  return total;
}

function HighlightText({ text, terms }: { text: string; terms: string[] }) {
  const validTerms = terms.filter((t) => t.length > 0);
  if (validTerms.length === 0 || !text) {
    return <>{text}</>;
  }

  const pattern = new RegExp(`(${validTerms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = validTerms.some((t) => part.toLowerCase() === t.toLowerCase());
        return isMatch ? (
          <mark
            key={idx}
            className="bg-sky-500/15 dark:bg-sky-400/25 text-sky-700 dark:text-sky-300 rounded px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        );
      })}
    </>
  );
}

function buildExcerpt(content: string, terms: string[]): string {
  const normalized = content.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (terms.length === 0) return normalized.slice(0, 140);

  const lower = normalized.toLowerCase();
  let firstIdx = -1;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx !== -1 && (firstIdx === -1 || idx < firstIdx)) {
      firstIdx = idx;
    }
  }

  if (firstIdx === -1) return normalized.slice(0, 140);

  const start = Math.max(0, firstIdx - 42);
  const end = Math.min(normalized.length, start + 150);
  const slice = normalized.slice(start, end);
  return `${start > 0 ? '…' : ''}${slice}${end < normalized.length ? '…' : ''}`;
}

export function SearchChatsModal() {
  const { activeModal, closeModal, conversations, selectChat } = useBot();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [sortMode, setSortMode] = useState<SortMode>('relevant');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isOpen = activeModal === 'search';

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setScope('all');
      setSortMode('relevant');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const scopeCounts = useMemo(() => {
    let active = 0;
    let pinned = 0;
    let archived = 0;
    for (const c of conversations) {
      if (c.isArchived) {
        archived += 1;
      } else {
        active += 1;
        if (c.isPinned) pinned += 1;
      }
    }
    return {
      all: conversations.length,
      active,
      pinned,
      archived,
    };
  }, [conversations]);

  const terms = useMemo(() => {
    return Array.from(
      new Set(
        query
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean)
      )
    );
  }, [query]);

  const results = useMemo<ScoredResult[]>(() => {
    const scoped = conversations.filter((c) => {
      if (scope === 'active') return !c.isArchived;
      if (scope === 'pinned') return !c.isArchived && c.isPinned;
      if (scope === 'archived') return c.isArchived;
      return true;
    });

    if (terms.length === 0) {
      return [...scoped]
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.updatedAt - a.updatedAt;
        })
        .slice(0, 20)
        .map((conversation) => {
          const lastMsg = conversation.messages[conversation.messages.length - 1];
          return {
            conversation,
            score: 0,
            matchCount: 0,
            titleMatched: false,
            matchedRole: lastMsg?.role ?? null,
            snippet: lastMsg ? buildExcerpt(lastMsg.content, []) : 'Empty conversation',
          };
        });
    }

    const scored: ScoredResult[] = [];
    for (const conversation of scoped) {
      const titleLower = conversation.title.toLowerCase();
      const titleHits = countOccurrences(titleLower, terms);

      let msgMatches = 0;
      let totalMsgHits = 0;
      let bestMsg: Conversation['messages'][number] | null = null;
      let bestMsgHits = 0;

      for (const m of conversation.messages) {
        const lower = m.content.toLowerCase();
        const hits = countOccurrences(lower, terms);
        if (hits > 0) {
          msgMatches += 1;
          totalMsgHits += hits;
          if (hits > bestMsgHits) {
            bestMsgHits = hits;
            bestMsg = m;
          }
        }
      }

      // Require every query token to appear somewhere across title or messages
      const combinedText = `${titleLower}\n${conversation.messages
        .map((m) => m.content.toLowerCase())
        .join('\n')}`;
      const allTermsPresent = terms.every((t) => combinedText.includes(t));

      if (!allTermsPresent) continue;

      const fullQueryLower = query.trim().toLowerCase();
      const exactTitleBonus = titleLower === fullQueryLower ? 80 : titleLower.includes(fullQueryLower) ? 35 : 0;
      const pinnedBonus = conversation.isPinned && !conversation.isArchived ? 6 : 0;
      const score = titleHits * 25 + exactTitleBonus + msgMatches * 8 + Math.min(totalMsgHits, 20) * 2 + pinnedBonus;

      const fallbackMsg = conversation.messages[0] ?? null;
      const chosenMsg = bestMsg ?? fallbackMsg;

      scored.push({
        conversation,
        score,
        matchCount: msgMatches + (titleHits > 0 ? 1 : 0),
        titleMatched: titleHits > 0,
        matchedRole: chosenMsg?.role ?? null,
        snippet: chosenMsg
          ? buildExcerpt(chosenMsg.content, bestMsg ? terms : [])
          : 'Matched conversation title',
      });
    }

    scored.sort((a, b) => {
      if (sortMode === 'relevant' && b.score !== a.score) {
        return b.score - a.score;
      }
      return b.conversation.updatedAt - a.conversation.updatedAt;
    });

    return scored;
  }, [conversations, scope, terms, query, sortMode]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, scope, sortMode]);

  useEffect(() => {
    if (selectedIndex >= results.length) {
      setSelectedIndex(Math.max(0, results.length - 1));
    }
  }, [results.length, selectedIndex]);

  useEffect(() => {
    const activeEl = itemRefs.current[selectedIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  const openSelected = (convId: string) => {
    selectChat(convId);
    closeModal();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
      }
    } else if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      const target = results[selectedIndex];
      if (target) {
        openSelected(target.conversation.id);
      }
    }
  };

  const scopeTabs: Array<{ id: SearchScope; label: string; count: number }> = [
    { id: 'all', label: 'All', count: scopeCounts.all },
    { id: 'active', label: 'Active', count: scopeCounts.active },
    { id: 'pinned', label: 'Pinned', count: scopeCounts.pinned },
    { id: 'archived', label: 'Archived', count: scopeCounts.archived },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Search Chats"
      subtitle="Instant full-text search across conversation titles and messages"
      maxWidthClass="max-w-2xl"
    >
      {/* Search Input & Filters */}
      <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search by keyword, topic, code snippet, or title..."
            aria-label="Search conversations"
            className="w-full h-11 pl-10 pr-10 rounded-xl bg-neutral-50 dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-sky-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scope Tabs & Sort Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Search scope">
            {scopeTabs.map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScope(tab.id)}
                  className={`min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-sky-500 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-sky-100' : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSortMode((prev) => (prev === 'relevant' ? 'recent' : 'relevant'))}
            aria-label="Toggle sort order"
            className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <ArrowDownUp className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>{sortMode === 'relevant' ? 'Best match' : 'Most recent'}</span>
          </button>
        </div>
      </div>

      {/* Results List */}
      <div className="p-2 max-h-[52vh] overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/80">
        {results.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
              {query.trim()
                ? `No conversations matching "${query.trim()}"`
                : 'No conversations in this view'}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              {query.trim()
                ? 'Try broader keywords or switch the filter tab above.'
                : 'Start a new conversation or select another filter.'}
            </p>
          </div>
        ) : (
          results.map((item, idx) => {
            const { conversation: conv, matchCount, matchedRole, snippet } = item;
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={conv.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => openSelected(conv.id)}
                className={`w-full flex items-start gap-3 p-3 rounded-xl text-left transition-colors ${
                  isSelected
                    ? 'bg-neutral-100 dark:bg-neutral-800/90'
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    isSelected
                      ? 'bg-sky-500 text-white'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {conv.isArchived ? (
                    <Archive className="w-4 h-4" />
                  ) : conv.isPinned ? (
                    <Pin className="w-4 h-4" />
                  ) : (
                    <MessageSquare className="w-4 h-4" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                      <HighlightText text={conv.title} terms={terms} />
                    </p>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0 tabular-nums">
                      {formatShortDate(conv.updatedAt)}
                    </span>
                  </div>

                  <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 mt-0.5 leading-relaxed">
                    {matchedRole && (
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 mr-1">
                        {matchedRole === 'user' ? 'You:' : 'CHAT:'}
                      </span>
                    )}
                    <HighlightText text={snippet} terms={terms} />
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                    <span>{conv.messages.length} messages</span>
                    {terms.length > 0 && matchCount > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-sky-600 dark:text-sky-400 font-medium">
                          {matchCount} {matchCount === 1 ? 'match' : 'matches'}
                        </span>
                      </>
                    )}
                    {conv.isPinned && !conv.isArchived && (
                      <>
                        <span>·</span>
                        <span>Pinned</span>
                      </>
                    )}
                    {conv.isLocked && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" />
                          Locked
                        </span>
                      </>
                    )}
                    {conv.isArchived && (
                      <>
                        <span>·</span>
                        <span>Archived</span>
                      </>
                    )}
                  </div>
                </div>

                {isSelected && (
                  <CornerDownLeft className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-1 hidden sm:block" />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Footer Count */}
      <div className="px-4 py-2.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#1A1A1A] flex items-center justify-between gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
        <span className="tabular-nums">
          {results.length} {results.length === 1 ? 'conversation' : 'conversations'}
          {terms.length === 0 && scopeCounts.all > results.length ? ' (showing recent)' : ''}
        </span>
      </div>
    </Modal>
  );
}
