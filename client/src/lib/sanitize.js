import DOMPurify from 'dompurify';

// Every link opens in a new tab and leaks nothing about us.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer nofollow');
  }
});

const PURIFY_OPTIONS = {
  WHOLE_DOCUMENT: true,
  ADD_ATTR: ['target'],
  FORBID_TAGS: ['form', 'input', 'button', 'textarea', 'select', 'option', 'meta', 'link', 'base', 'iframe', 'frame', 'object', 'embed'],
  FORBID_ATTR: ['srcset', 'ping', 'formaction', 'action'],
};

/**
 * Sanitises email HTML and wraps it in a standalone document for <iframe srcdoc>.
 * A CSP meta tag blocks scripts, and blocks remote images unless allowed —
 * that stops tracking pixels from telling the sender you opened the mail.
 */
export function buildEmailDocument(html, { allowRemoteImages = false } = {}) {
  const clean = DOMPurify.sanitize(html || '', PURIFY_OPTIONS);
  const imgSrc = allowRemoteImages ? 'data: https: http:' : 'data:';
  const fontSrc = allowRemoteImages ? 'data: https:' : 'data:';
  const head = `
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imgSrc}; style-src 'unsafe-inline'; font-src ${fontSrc}; media-src ${imgSrc};">
    <base target="_blank">
    <style>
      html,body{margin:0;padding:0;background:#fff;color:#111;}
      body{padding:16px;font:14px/1.5 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;word-wrap:break-word;overflow-wrap:anywhere;}
      img{max-width:100%;height:auto;}
      table{max-width:100%;}
      pre{white-space:pre-wrap;}
    </style>`;

  // DOMPurify returns <html><head>…</head><body>…</body></html>; put our tags first in <head>.
  const doc = /<head[^>]*>/i.test(clean)
    ? clean.replace(/<head[^>]*>/i, (m) => `${m}${head}`)
    : `<html><head>${head}</head><body>${clean}</body></html>`;
  return `<!doctype html>${doc}`;
}

export function hasRemoteImages(html) {
  return /<img[^>]+src\s*=\s*["']?https?:/i.test(html || '') || /url\(\s*["']?https?:/i.test(html || '');
}
