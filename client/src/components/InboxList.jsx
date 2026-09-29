import { useEffect, useState } from 'react';
import { senderLabel, timeAgo } from '../lib/format.js';
import { InboxIcon, PaperclipIcon } from './Icons.jsx';

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export default function InboxList({ messages, selectedId, onSelect, loading }) {
  const now = useNow();

  if (loading) {
    return (
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {[0, 1, 2].map((i) => (
          <li key={i} className="space-y-2 p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          </li>
        ))}
      </ul>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="relative mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-indigo-50 text-indigo-500 dark:bg-indigo-950/50">
          <InboxIcon size={28} />
          <span className="absolute -right-1 -top-1 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-indigo-500" />
          </span>
        </div>
        <p className="font-medium">Waiting for incoming emails…</p>
        <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
          Emails sent to your address appear here automatically — no need to refresh.
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {messages.map((m) => {
        const unread = !m.seen;
        const active = m.id === selectedId;
        return (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onSelect(m.id)}
              className={`flex w-full gap-3 px-4 py-3.5 text-left transition ${
                active ? 'bg-indigo-50 dark:bg-indigo-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${unread ? 'bg-indigo-500' : 'bg-transparent'}`}
                aria-label={unread ? 'Unread' : undefined}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={`truncate text-sm ${unread ? 'font-bold' : 'font-medium text-slate-700 dark:text-slate-300'}`}>
                    {senderLabel(m.from)}
                  </span>
                  <time
                    className="shrink-0 text-xs text-slate-500 dark:text-slate-400"
                    dateTime={m.receivedAt}
                    title={new Date(m.receivedAt).toLocaleString()}
                  >
                    {timeAgo(m.receivedAt, now)}
                  </time>
                </span>
                <span className={`mt-0.5 flex items-center gap-1.5 truncate text-sm ${unread ? 'font-semibold' : 'text-slate-700 dark:text-slate-300'}`}>
                  {m.attachments?.length > 0 && <PaperclipIcon size={14} className="shrink-0 text-slate-400" />}
                  <span className="truncate">{m.subject}</span>
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  {m.otp && (
                    <span className="shrink-0 rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                      {m.otp}
                    </span>
                  )}
                  <span className="truncate text-xs text-slate-500 dark:text-slate-400">{m.preview || 'No preview available'}</span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
