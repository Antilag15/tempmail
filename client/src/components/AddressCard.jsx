import { useEffect, useState } from 'react';
import CountdownRing from './CountdownRing.jsx';
import { CheckIcon, CopyIcon, EditIcon, PlusIcon, RefreshIcon, TrashIcon } from './Icons.jsx';
import { copyText } from '../lib/format.js';
import { useToast } from './Toast.jsx';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

function usernameError(name) {
  if (!name) return null;
  if (!USERNAME_RE.test(name)) return '3–30 characters: a-z, 0-9, dot, underscore, hyphen';
  if (name.startsWith('.') || name.endsWith('.') || name.includes('..')) return 'No leading, trailing or double dots';
  return null;
}

export default function AddressCard({ inbox, domains, connected, refreshing, onRefresh, onNew, onDelete, onCustom }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState('');
  const [domain, setDomain] = useState(domains[0] || '');
  const [busy, setBusy] = useState(null); // 'new' | 'delete' | 'custom'

  useEffect(() => {
    if (!domains.includes(domain) && domains[0]) setDomain(domains[0]);
  }, [domains, domain]);

  async function handleCopy() {
    if (!inbox) return;
    const ok = await copyText(inbox.address);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } else {
      toast('Could not copy — select the address manually.', 'error');
    }
  }

  async function run(kind, fn) {
    setBusy(kind);
    try {
      await fn();
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function handleCustom(e) {
    e.preventDefault();
    const name = username.trim().toLowerCase();
    if (!name || usernameError(name)) return;
    const ok = await run('custom', () => onCustom({ username: name, domain }));
    if (ok) {
      setUsername('');
      setEditing(false);
      toast('Custom address created', 'success');
    }
  }

  function handleDelete() {
    if (!window.confirm('Delete this inbox and all its emails now? A new address will be created.')) return;
    run('delete', async () => {
      await onDelete();
      toast('Inbox deleted', 'success');
    });
  }

  const nameError = usernameError(username.trim().toLowerCase());

  return (
    <section className="card p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Your temporary address
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] normal-case tracking-normal ${
                connected
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
              }`}
              title={connected ? 'Real-time updates active' : 'Checking for mail every 5 seconds'}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'}`} />
              {connected ? 'Live' : 'Polling'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!inbox}
            className="group flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50/50 sm:px-4 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30"
            title="Click to copy"
          >
            <span className="min-w-0 flex-1 break-all font-mono text-base font-semibold sm:truncate sm:text-xl">
              {inbox ? inbox.address : <span className="inline-block h-6 w-64 max-w-full animate-pulse rounded bg-slate-200 dark:bg-slate-700" />}
            </span>
            <span className="shrink-0 text-slate-400 group-hover:text-indigo-500">
              {copied ? <CheckIcon className="text-emerald-500" /> : <CopyIcon />}
            </span>
          </button>
        </div>

        {inbox && <CountdownRing createdAt={inbox.createdAt ?? inbox.expiresAt - 3_600_000} expiresAt={inbox.expiresAt} />}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button type="button" className="btn-primary" onClick={handleCopy} disabled={!inbox}>
          {copied ? <CheckIcon /> : <CopyIcon />} {copied ? 'Copied!' : 'Copy'}
        </button>
        <button type="button" className="btn-ghost" onClick={onRefresh} disabled={!inbox || refreshing}>
          <RefreshIcon className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
        <button type="button" className="btn-ghost" onClick={() => run('new', () => onNew())} disabled={busy !== null}>
          <PlusIcon /> {busy === 'new' ? 'Creating…' : 'New address'}
        </button>
        <button type="button" className="btn-danger" onClick={handleDelete} disabled={!inbox || busy !== null}>
          <TrashIcon /> {busy === 'delete' ? 'Deleting…' : 'Delete'}
        </button>
        <button
          type="button"
          className="btn-ghost col-span-2 sm:col-span-1 sm:ml-auto"
          onClick={() => setEditing((v) => !v)}
          aria-expanded={editing}
        >
          <EditIcon /> Custom address
        </button>
      </div>

      {editing && (
        <form onSubmit={handleCustom} className="mt-4 rounded-xl bg-slate-50 p-3 sm:p-4 dark:bg-slate-800/50">
          <label htmlFor="username" className="mb-2 block text-sm font-medium">
            Choose your own username
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id="username"
              className="input font-mono sm:flex-1"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))}
              placeholder="yourname"
              maxLength={30}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(nameError)}
              aria-describedby="username-help"
            />
            <span className="hidden text-slate-400 sm:block">@</span>
            <select
              className="input font-mono sm:w-auto"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              aria-label="Domain"
            >
              {domains.map((d) => (
                <option key={d} value={d}>
                  @{d}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-primary" disabled={!username || Boolean(nameError) || busy !== null}>
              {busy === 'custom' ? 'Creating…' : 'Create'}
            </button>
          </div>
          <p id="username-help" className={`mt-2 text-xs ${nameError ? 'text-rose-500' : 'text-slate-500 dark:text-slate-400'}`}>
            {nameError || 'Letters a-z, numbers, dot, underscore and hyphen. 3–30 characters.'}
          </p>
        </form>
      )}
    </section>
  );
}
