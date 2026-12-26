import React, { memo } from 'react';
import { Box } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export const MARKDOWN_LIMIT = 200000;
const allowed = ['p','br','hr','h1','h2','h3','h4','h5','h6','strong','em','del','ul','ol','li','blockquote','code','pre','table','thead','tbody','tr','th','td','a','img','mark'];
const plainText = (children) => (Array.isArray(children) ? children : [children]).map((child) => typeof child === 'string' ? child : '').join('');
function classifyHref(href) {
  if (typeof href !== 'string' || !href || typeof window === 'undefined') return null;
  try {
    const url = new URL(href, window.location.origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const absolute = /^https?:\/\//i.test(href);
    // Decide by the resolved origin, never by the raw prefix: "/\host" resolves to another host in browsers.
    if (url.origin === window.location.origin && (absolute || (href.startsWith('/') && !href.startsWith('//')))) {
      const path = url.pathname + url.search + url.hash;
      return { type: 'app', href: path, path };
    }
    if (absolute) return { type: 'external', href: url.href };
  } catch { /* Render malformed URLs as plain text. */ }
  return null;
}

const MASK = '[MASKED]';
const MARK_SX = { display: 'inline-flex', alignItems: 'center', gap: 0.375, bgcolor: 'action.hover', color: 'text.secondary', borderRadius: 0.5, px: 0.75, fontSize: '0.8125rem', lineHeight: '20px', verticalAlign: 'baseline' };

/** The grey mark for a protected passage. The stored text keeps `[MASKED]`; only the display changes. */
function ProtectedMark() {
  const { t } = useTranslation();
  return <Box component="mark" title={t('Chat.protectedTitle')} sx={MARK_SX}><LockIcon sx={{ fontSize: 13 }} aria-hidden="true" />{t('Chat.protectedMark')}</Box>;
}

// Splits every plain text node at the placeholder; code stays untouched.
function remarkProtectedMarks() {
  const split = (node) => {
    if (!Array.isArray(node.children)) return;
    node.children = node.children.flatMap((child) => {
      if (child.type !== 'text' || !child.value.includes(MASK)) { split(child); return [child]; }
      const parts = child.value.split(MASK);
      return parts.flatMap((part, index) => [
        ...(part ? [{ type: 'text', value: part }] : []),
        ...(index < parts.length - 1 ? [{ type: 'protectedMark', data: { hName: 'mark' }, children: [] }] : []),
      ]);
    });
  };
  return split;
}
const REMARK_PLUGINS = [remarkGfm, remarkProtectedMarks];

function MarkdownReply({ text = '', onNavigate }) {
  const { t } = useTranslation();
  if (text.length > MARKDOWN_LIMIT) {
    const parts = text.split(MASK);
    return <Box sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{parts.map((part, index) => <React.Fragment key={index}>{part}{index < parts.length - 1 ? <ProtectedMark /> : null}</React.Fragment>)}</Box>;
  }
  return <Box sx={{ minWidth: 0, overflowWrap: 'anywhere', '& p': { my: 1 }, '& table': { borderCollapse: 'collapse' }, '& th,& td': { border: 1, borderColor: 'divider', p: 1 }, '& pre': { overflowX: 'auto', bgcolor: 'action.hover', p: 1, borderRadius: 1 }, '& blockquote': { borderLeft: 2, borderColor: 'divider', pl: 1, color: 'text.secondary' } }}>
    <ReactMarkdown remarkPlugins={REMARK_PLUGINS} allowedElements={allowed} unwrapDisallowed components={{
      mark: () => <ProtectedMark />,
      a: ({ href, children }) => {
        const label = plainText(children);
        const link = classifyHref(href);
        if (!link) return <span>{children}{href && href !== label ? ' (' + href + ')' : ''}</span>;
        const handleClick = (event) => {
          if (link.type === 'app' && onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
            event.preventDefault();
            onNavigate(link.path);
          }
        };
        return <a href={link.href} onClick={handleClick} {...(link.type === 'external' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
      },
      img: ({ alt, src }) => <span>{alt || src || ''}</span>,
      table: ({ children }) => <Box role="region" tabIndex={0} aria-label={t('Chat.markdownTable')} sx={{ overflowX: 'auto', maxWidth: '100%' }}><table>{children}</table></Box>,
      pre: ({ children }) => <pre tabIndex={0} aria-label={t('Chat.markdownCode')}>{children}</pre>,
    }}>{text}</ReactMarkdown>
  </Box>;
}
export default memo(MarkdownReply);
