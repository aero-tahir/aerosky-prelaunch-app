import React from 'react';

interface MarkdownProps {
  content?: string;
  className?: string;
}

type Segment =
  | { type: 'code'; lang: string; code: string }
  | { type: 'text'; text: string };

/**
 * Splits markdown into fenced code blocks and text segments so code blocks
 * adjacent to or inside lists never collapse into inline code spans.
 */
function splitCodeSegments(content: string): Segment[] {
  const segments: Segment[] = [];
  const fenceRegex = /```([\w-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: content.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      lang: (match[1] || '').trim(),
      code: match[2].replace(/\r?\n$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', text: content.slice(lastIndex) });
  }

  return segments;
}

export const Markdown: React.FC<MarkdownProps> = ({ content, className = '' }) => {
  if (!content) return null;

  const segments = splitCodeSegments(content);
  let blockKey = 0;

  return (
    <div className={`space-y-5 text-sky-200/80 leading-relaxed ${className}`}>
      {segments.map((seg) => {
        if (seg.type === 'code') {
          const key = `code-${blockKey++}`;
          return (
            <div key={key} className="my-5 rounded-2xl border border-white/[0.06] bg-sky-900/40 overflow-hidden shadow-[inset_0_1px_4px_rgba(0,0,0,0.6)]">
              {seg.lang && (
                <div className="px-4 py-1.5 border-b border-white/[0.05] bg-white/[0.02] text-[10px] font-mono font-bold uppercase tracking-widest text-sky-200/70">
                  {seg.lang}
                </div>
              )}
              <pre className="p-4 font-mono text-xs text-emerald-400 overflow-x-auto leading-relaxed">
                <code>{seg.code}</code>
              </pre>
            </div>
          );
        }

        const blocks = seg.text.split(/\n\n+/);
        return blocks.map((block) => {
          const trimmed = block.trim();
          if (!trimmed) return null;
          const key = `blk-${blockKey++}`;

          // Headings
          if (trimmed.startsWith('# ')) {
            const text = trimmed.replace(/^#\s+/, '').trim();
            return (
              <h1
                key={key}
                className="text-2xl sm:text-3xl font-bold text-white mt-8 mb-4 tracking-tight"
                dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(text) }}
              />
            );
          }
          if (trimmed.startsWith('## ')) {
            const text = trimmed.replace(/^##\s+/, '').trim();
            const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
            const id = cleanText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
            return (
              <h2
                key={key}
                id={id}
                className="text-xl sm:text-2xl font-bold text-white mt-8 mb-4 border-b border-white/5 pb-2 scroll-mt-24"
                dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(text) }}
              />
            );
          }
          if (trimmed.startsWith('### ')) {
            const text = trimmed.replace(/^###\s+/, '').trim();
            const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
            const id = cleanText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
            return (
              <h3
                key={key}
                id={id}
                className="text-lg sm:text-xl font-bold text-white mt-6 mb-3 scroll-mt-24"
                dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(text) }}
              />
            );
          }

          // Lists (Unordered)
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            const items = trimmed.split('\n').map((item) => item.replace(/^[-*]\s+/, ''));
            return (
              <ul key={key} className="list-none space-y-2.5 pl-6 my-5 text-sky-200/85">
                {items.map((item, idx) => (
                  <li
                    key={idx}
                    className="relative before:content-[''] before:w-1.5 before:h-1.5 before:bg-saffron before:rounded-full before:absolute before:-left-5 before:top-2.5"
                    dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(item) }}
                  />
                ))}
              </ul>
            );
          }

          // Lists (Ordered)
          if (/^\d+\.\s+/.test(trimmed)) {
            const items = trimmed.split('\n').map((item) => item.replace(/^\d+\.\s+/, ''));
            return (
              <ol key={key} className="list-decimal list-inside space-y-2.5 pl-4 text-sky-200/85 my-5 marker:text-saffron marker:font-mono marker:font-bold">
                {items.map((item, idx) => (
                  <li key={idx} className="pl-1" dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(item) }} />
                ))}
              </ol>
            );
          }

          // Blockquotes
          if (trimmed.startsWith('>')) {
            const quoteText = trimmed.replace(/^>\s*/gm, '').trim();
            return (
              <blockquote key={key} className="pl-5 border-l-4 border-saffron/40 italic text-sky-200/80 my-6 py-1 bg-white/[0.01] rounded-r-2xl">
                <span dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(quoteText) }} />
              </blockquote>
            );
          }

          // Normal Paragraph
          return (
            <p
              key={key}
              className="mb-4 text-sky-200/85 leading-relaxed text-sm sm:text-base last:mb-0"
              dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(trimmed) }}
            />
          );
        });
      })}
    </div>
  );
};

function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function parseInlineMarkdown(text: string): string {
  if (!text) return '';

  // Escape HTML entities including quotes to prevent injection
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  // Protect inline code spans first so *, _, or URLs inside backticks stay untouched
  const codeTokens: string[] = [];
  html = html.replace(/`([^`]+)`/g, (_match, code) => {
    const idx = codeTokens.length;
    codeTokens.push(
      `<code class="bg-white/5 px-1.5 py-0.5 rounded font-mono text-xs text-amber-400 break-all">${code}</code>`
    );
    return `\u0000CODE_${idx}\u0000`;
  });

  // Links: [text](url) with strict protocol allowlist
  html = html.replace(/\[(.*?)\]\((.*?)\)/g, (_match, linkText, url) => {
    const decodedUrl = url.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'");
    if (!isSafeHref(decodedUrl)) {
      return linkText;
    }
    const safeAttrUrl = decodedUrl.replace(/"/g, '&quot;');
    return `<a href="${safeAttrUrl}" class="text-amber-400 hover:text-amber-300 underline font-medium transition-colors" target="_blank" rel="noopener noreferrer">${linkText}</a>`;
  });

  // Bold: **text**
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="text-white font-semibold">$1</strong>');

  // Italic: *text*
  html = html.replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');

  // Restore inline code spans
  html = html.replace(/\u0000CODE_(\d+)\u0000/g, (_match, idx) => codeTokens[Number(idx)] || '');

  return html;
}

export default Markdown;
