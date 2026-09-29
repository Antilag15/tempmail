import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AddressCard from '../components/AddressCard.jsx';
import InboxList from '../components/InboxList.jsx';
import MessageView from '../components/MessageView.jsx';
import { BoltIcon, ClockIcon, ShieldIcon } from '../components/Icons.jsx';
import { useToast } from '../components/Toast.jsx';
import { useInbox } from '../hooks/useInbox.js';
import { api } from '../lib/api.js';

const features = [
  { icon: BoltIcon, title: 'Instant & real-time', text: 'No signup. Emails appear the moment they arrive.' },
  { icon: ShieldIcon, title: 'Private by design', text: 'Scripts stripped, trackers blocked, nothing ever sent from your address.' },
  { icon: ClockIcon, title: 'Self-destructing', text: 'Your inbox and every email in it are erased automatically when the timer ends.' },
];

export default function Home() {
  const toast = useToast();
  const { inbox, messages, status, error, refreshing, connected, create, refresh, remove, markRead } = useInbox({
    onNotice: toast,
  });
  const [domains, setDomains] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    api.domains().then((d) => setDomains(d.domains)).catch(() => {});
  }, []);

  // Close the open message if the inbox changes underneath it.
  useEffect(() => setSelectedId(null), [inbox?.address]);

  const unread = messages.filter((m) => !m.seen).length;

  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) TempMail — Free Disposable Email` : 'TempMail — Free Disposable Email';
  }, [unread]);

  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="pb-6 pt-8 text-center sm:pt-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Free <span className="text-indigo-600 dark:text-indigo-400">temporary email</span> in one click
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
          Stop spam and protect your real inbox. Use this disposable address for sign-ups, verification codes and downloads.
        </p>
      </section>

      {status === 'error' ? (
        <div className="card p-6 text-center">
          <p className="font-medium text-rose-600 dark:text-rose-400">Could not create an inbox</p>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
          <button type="button" className="btn-primary mt-4" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      ) : (
        <AddressCard
          inbox={inbox}
          domains={domains}
          connected={connected}
          refreshing={refreshing}
          onRefresh={() => refresh()}
          onNew={() => create({ domain: inbox?.address.split('@')[1] })}
          onDelete={remove}
          onCustom={create}
        />
      )}

      <section className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <h2 className="font-semibold">
            Inbox
            {messages.length > 0 && (
              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {messages.length}
              </span>
            )}
          </h2>
          {unread > 0 && <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{unread} unread</span>}
        </div>

        <div className="grid min-h-[420px] grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className={`${selectedId ? 'hidden lg:block' : ''} lg:max-h-[75vh] lg:overflow-y-auto lg:border-r lg:border-slate-100 lg:dark:border-slate-800`}>
            <InboxList messages={messages} selectedId={selectedId} onSelect={setSelectedId} loading={status === 'loading'} />
          </div>
          <div className={`${selectedId ? '' : 'hidden lg:flex'} min-w-0 lg:max-h-[75vh] lg:overflow-y-auto`}>
            {selectedId && inbox ? (
              <div className="w-full">
                <MessageView messageId={selectedId} token={inbox.token} onBack={() => setSelectedId(null)} onLoaded={markRead} />
              </div>
            ) : (
              <div className="hidden w-full items-center justify-center p-10 text-sm text-slate-400 lg:flex">
                Select an email to read it
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card p-5">
            <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <Icon />
            </div>
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{text}</p>
          </div>
        ))}
      </section>

      <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Questions? Read the <Link to="/faq" className="text-indigo-600 hover:underline dark:text-indigo-400">FAQ</Link>.
      </p>
    </div>
  );
}
