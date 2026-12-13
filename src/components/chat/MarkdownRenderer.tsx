import React, { memo, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

interface HtmlTokenNode {
  type: 'text' | 'span';
  text?: string;
  className?: string;
  children?: HtmlTokenNode[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'");
}

function parseHljsToReactNodes(html: string): React.ReactNode[] {
  const tokenRegex = /(<span class="([^"]*)">|<\/span>)/g;
  const root: HtmlTokenNode[] = [];
  const stack: HtmlTokenNode[][] = [root];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = decodeHtmlEntities(html.slice(lastIndex, match.index));
      stack[stack.length - 1].push({ type: 'text', text: textChunk });
    }

    if (match[0] === '</span>') {
      if (stack.length > 1) {
        stack.pop();
      }
    } else {
      const spanNode: HtmlTokenNode = {
        type: 'span',
        className: match[2],
        children: [],
      };
      stack[stack.length - 1].push(spanNode);
      stack.push(spanNode.children!);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < html.length) {
    stack[stack.length - 1].push({
      type: 'text',
      text: decodeHtmlEntities(html.slice(lastIndex)),
    });
  }

  const renderNodes = (nodes: HtmlTokenNode[], keyPrefix: string): React.ReactNode[] =>
    nodes.map((node, index) => {
      const key = `${keyPrefix}-${index}`;
      if (node.type === 'text') {
        return <React.Fragment key={key}>{node.text}</React.Fragment>;
      }
      return (
        <span key={key} className={node.className}>
          {renderNodes(node.children ?? [], key)}
        </span>
      );
    });

  return renderNodes(root, 'hljs');
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const highlightedNodes = useMemo(() => {
    try {
      const result =
        language && hljs.getLanguage(language)
          ? hljs.highlight(code, { language, ignoreIllegals: true })
          : hljs.highlightAuto(code);
      return parseHljsToReactNodes(result.value);
    } catch {
      return code;
    }
  }, [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="my-3 rounded-2xl border border-white/95 dark:border-neutral-700/80 bg-white/95 dark:bg-[#171717] shadow-[0_2px_14px_rgba(14,165,233,0.08)] dark:shadow-none overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-sky-100/80 dark:border-neutral-700/80 bg-sky-50/70 dark:bg-[#262626]">
        <span className="text-xs font-mono font-medium text-neutral-700 dark:text-neutral-300">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-neutral-700 hover:text-neutral-950 hover:bg-neutral-200 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800 transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code className="hljs">{highlightedNodes}</code>
      </pre>
    </div>
  );
}

export const MarkdownRenderer = memo(function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <div className="bot-prose text-neutral-950 dark:text-neutral-100 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-display text-xl font-semibold text-neutral-950 dark:text-white mt-5 mb-2.5 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white mt-4 mb-2 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display text-base font-semibold text-neutral-950 dark:text-white mt-3.5 mb-1.5 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc pl-5 mb-3 space-y-1.5 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 mb-3 space-y-1.5 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-3 px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-600 dark:text-sky-400 underline underline-offset-2 hover:text-sky-700 dark:hover:text-sky-300"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-transparent">
              <table className="w-full text-left text-sm border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 font-semibold text-neutral-950 dark:text-white">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2 border-t border-neutral-200 dark:border-neutral-800">
              {children}
            </td>
          ),
          hr: () => <hr className="my-4 border-neutral-200 dark:border-neutral-800" />,
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const textContent = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || textContent.includes('\n');

            if (isBlock) {
              return <CodeBlock language={match?.[1] ?? ''} code={textContent} />;
            }

            return (
              <code
                className="px-1.5 py-0.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-200/80 dark:border-transparent text-[0.875em] font-mono text-neutral-950 dark:text-white"
                {...props}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
