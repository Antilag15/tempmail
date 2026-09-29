import { Link } from 'react-router-dom';

const faqs = [
  {
    q: 'What is a temporary email?',
    a: 'A disposable address that works instantly without registration. Use it anywhere you don’t want to give out your real email — sign-ups, free trials, downloads, forums — and keep spam out of your personal inbox.',
  },
  {
    q: 'How long does my address last?',
    a: 'Each inbox lives for the time shown on the countdown ring (60 minutes by default). When it reaches zero the inbox and all its emails are permanently deleted and you get a fresh address automatically.',
  },
  {
    q: 'Can I send email from this address?',
    a: 'No. The service is receive-only. Nothing is ever sent from your temporary address, which also means it cannot be abused to send spam.',
  },
  {
    q: 'Do I need to refresh the page?',
    a: 'No. New emails appear in real time. If a live connection isn’t possible (for example behind some corporate proxies) the page checks for new mail every 5 seconds. The Refresh button is there if you want to check manually.',
  },
  {
    q: 'Will I keep my address if I close the tab?',
    a: 'Yes — as long as it hasn’t expired. The address and its access key are stored in your browser, so reloading or reopening the site brings you back to the same inbox.',
  },
  {
    q: 'Can I choose my own username?',
    a: 'Yes. Click “Custom address”, type a username (a-z, 0-9, dot, underscore or hyphen, 3–30 characters) and pick a domain. If someone else is currently using that name you’ll be asked to pick another.',
  },
  {
    q: 'Can someone else read my inbox?',
    a: 'Only the browser that created an inbox holds its secret access key, so other visitors can’t open your emails even if they know the address. Still, never use a temporary address for anything important — see below.',
  },
  {
    q: 'Why doesn’t a website accept my temporary address?',
    a: 'Some services block known disposable domains. Try another domain from the dropdown if more than one is available.',
  },
  {
    q: 'What is the “verification code detected” box?',
    a: 'We look for 4–8 digit one-time codes in the subject and text of each email and show them large with a copy button, so you can grab your OTP in one click.',
  },
  {
    q: 'Why are images hidden?',
    a: 'Remote images are often tracking pixels that tell the sender you opened the email. They are blocked until you click “Show images”. Scripts are always removed.',
  },
  {
    q: 'Is there a size limit?',
    a: 'Yes, emails larger than 5 MB (including attachments) are rejected.',
  },
  {
    q: 'Should I use it for my bank, work or important accounts?',
    a: 'No. Once the inbox expires you lose access to it forever, so you couldn’t reset a password or recover the account. Use temporary email only for throwaway purposes.',
  },
];

export default function Faq() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Frequently asked questions</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">Everything you need to know about your disposable inbox.</p>
      <div className="mt-8 space-y-3">
        {faqs.map(({ q, a }) => (
          <details key={q} className="card group p-0 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-medium sm:p-5">
              {q}
              <span className="text-xl leading-none text-slate-400 transition group-open:rotate-45">+</span>
            </summary>
            <p className="px-4 pb-4 text-slate-600 sm:px-5 sm:pb-5 dark:text-slate-300">{a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-sm text-slate-500 dark:text-slate-400">
        Ready? <Link to="/" className="text-indigo-600 hover:underline dark:text-indigo-400">Go to your inbox →</Link>
      </p>
    </div>
  );
}
