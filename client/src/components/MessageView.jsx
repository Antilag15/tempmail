import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { copyText, formatBytes, senderLabel } from '../lib/format.js';
import { buildEmailDocument, hasRemoteImages } from '../lib/sanitize.js';
import { BackIcon, CheckIcon, CopyIcon, DownloadIcon, ImageIcon, PaperclipIcon } from './Icons.jsx';
import { useToast } from './Toast.jsx';

function OtpBox({ code }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (await copyText(code)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/60 dark:bg-emerald-950/30">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">Verification code detected</p>
        <p className="mt-1 select-all font-mono text-3xl font-bold tracking-[0.3em] text-emerald-900 sm:text-4xl dark:text-emerald-200">{code}</p>
      </div>
      <button type="button" onClick={copy} className="btn bg-emerald-600 text-white hover:bg-emerald-500">
        {copied ? <CheckIcon /> : <CopyIcon />} {copied ? 'Copied!' : 'Copy code'}
      </button>
    </div>
  );
}

function EmailFrame({ html, allowRemoteImages }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(300);
  const srcDoc = useMemo(() => buildEmailDocument(html, { allowRemoteImages }), [html, allowRemoteImages]);

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return undefined;
    let observer;
    const measure = () => {
      // Readable because of allow-same-origin; safe because scripts are never allowed.
      const doc = frame.contentDocument;
      if (doc?.documentElement) setHeight(Math.min(Math.max(doc.documentElement.scrollHeight, 150), 20000));
    };
    const onLoad = () => {
      measure();
      const body = frame.contentDocument?.body;
      if (body && 'ResizeObserver' in window) {
        observer = new ResizeObserver(measure);
        observer.observe(body);
      }
    };
    frame.addEventListener('load', onLoad);
    return () => {
      frame.removeEventListener('load', onLoad);
      observer?.disconnect();
    };
  }, [srcDoc]);

  return (
    <iframe
      ref={ref}
      title="Email content"
      srcDoc={srcDoc}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      className="block w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700"
      style={{ height }}
    />
  );
}

export default function MessageView({ messageId, token, onBack, onLoaded }) {
  const toast = useToast();
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [showImages, setShowImages] = useState(false);
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setMessage(null);
    setError(null);
    setShowImages(false);
    api
      .getMessage(messageId, token)
      .then((m) => {
        if (cancelled) return;
        setMessage(m);
        onLoaded?.(m.id);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageId, token]);

  async function download(att) {
    setDownloading(att.index);
    try {
      await api.downloadAttachment(message.id, att, token);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setDownloading(null);
    }
  }

  const remoteImages = message && hasRemoteImages(message.html);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 lg:hidden dark:border-slate-800">
        <button type="button" onClick={onBack} className="btn px-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
          <BackIcon /> Back to inbox
        </button>
      </div>

      {error && <p className="p-6 text-sm text-rose-500">{error}</p>}

      {!message && !error && (
        <div className="space-y-3 p-6">
          <div className="h-5 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
        </div>
      )}

      {message && (
        <article className="space-y-4 p-4 sm:p-6">
          <header>
            <h2 className="break-words text-lg font-semibold sm:text-xl">{message.subject}</h2>
            <div className="mt-2 flex flex-col gap-1 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between dark:text-slate-400">
              <p className="min-w-0 truncate">
                <span className="font-medium text-slate-900 dark:text-slate-100">{senderLabel(message.from)}</span>
                {message.from?.name && message.from?.address && <span> &lt;{message.from.address}&gt;</span>}
              </p>
              <time dateTime={message.receivedAt} className="shrink-0 text-xs">
                {new Date(message.receivedAt).toLocaleString()}
              </time>
            </div>
          </header>

          {message.otp && <OtpBox code={message.otp} />}

          {remoteImages && !showImages && (
            <div className="flex flex-col gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between dark:bg-slate-800 dark:text-slate-300">
              <span className="flex items-center gap-2">
                <ImageIcon size={14} /> Remote images are blocked to stop senders tracking you.
              </span>
              <button type="button" onClick={() => setShowImages(true)} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                Show images
              </button>
            </div>
          )}

          {message.html ? (
            <EmailFrame html={message.html} allowRemoteImages={showImages} />
          ) : (
            <pre className="whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-white p-4 font-sans text-sm dark:border-slate-700 dark:bg-slate-900">
              {message.text || '(empty message)'}
            </pre>
          )}

          {message.attachments?.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <PaperclipIcon size={16} /> {message.attachments.length} attachment{message.attachments.length > 1 ? 's' : ''}
              </h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {message.attachments.map((a) => (
                  <li key={a.index}>
                    <button
                      type="button"
                      onClick={() => download(a)}
                      disabled={downloading === a.index}
                      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50/50 disabled:opacity-60 dark:border-slate-700 dark:hover:bg-indigo-950/30"
                    >
                      <DownloadIcon className="shrink-0 text-indigo-500" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{a.filename}</span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          {formatBytes(a.size)} · {a.contentType}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Only open attachments from senders you trust.</p>
            </section>
          )}
        </article>
      )}
    </div>
  );
}
