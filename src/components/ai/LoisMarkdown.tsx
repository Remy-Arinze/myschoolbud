'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

/**
 * AI replies can carry text planted in a document or record ("prompt injection"). So:
 * - images never load (a planted image address could carry school data off to another site);
 * - only links inside Schoolbud, and email links, are clickable; any other link shows as text
 *   with its site name, so a friendly label can't hide where it really goes.
 */
function safeUrl(url: string): string {
  return /^(https?:|mailto:|#|\/(?!\/))/i.test(url) ? url : '';
}

function isOwnLink(href: string): boolean {
  if (/^(mailto:|#)/i.test(href) || /^\/(?!\/)/.test(href)) return true;
  try {
    return typeof window !== 'undefined' && new URL(href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function siteOf(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function LoisMarkdown({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  if (!text) return null;

  return (
    <div className={cn('lois-md', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrl}
        skipHtml
        components={{
          img: ({ alt }) => (alt ? <span>{alt}</span> : null),
          a: ({ href, children }) => {
            if (!href) return <>{children}</>;
            if (isOwnLink(href)) {
              return href.startsWith('/') ? (
                <a href={href}>{children}</a>
              ) : (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            }
            const site = siteOf(href);
            return (
              <span>
                {children}
                {site ? <span className="text-light-text-muted dark:text-dark-text-muted"> ({site})</span> : null}
              </span>
            );
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
