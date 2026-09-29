export default function Privacy() {
  return (
    <div className="prose-page mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm">Last updated: {new Date(2026, 8, 29).toLocaleDateString()}</p>

      <h2>Summary</h2>
      <p>
        We built this service to protect your privacy. We don’t ask who you are, we don’t use tracking or advertising cookies,
        and every email is deleted automatically when your inbox expires.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>
          <strong>Emails sent to your temporary address</strong> — sender, subject, body and attachments — stored in memory
          only until your inbox expires (60 minutes by default) or you delete it, whichever comes first.
        </li>
        <li>
          <strong>A hashed access key</strong> for your inbox, so only your browser can read it. The key itself is kept only in
          your browser’s local storage.
        </li>
        <li>
          <strong>Your IP address</strong>, held briefly in memory for rate limiting to prevent abuse. It is not linked to your
          inbox.
        </li>
      </ul>

      <h2>What we don’t do</h2>
      <ul>
        <li>We don’t require an account, name, phone number or real email address.</li>
        <li>We don’t sell or share data, and we don’t run third-party analytics or ads.</li>
        <li>We never send email from your temporary address.</li>
        <li>We don’t keep backups of inbox contents — once deleted, emails are gone.</li>
      </ul>

      <h2>Local storage</h2>
      <p>
        Your browser stores your current address, its access key and your theme preference so the page can restore them when
        you come back. You can clear this at any time from your browser settings.
      </p>

      <h2>Email content</h2>
      <p>
        HTML emails are sanitised before display: scripts are removed and remote images are blocked until you choose to load
        them, so senders cannot track when you open a message.
      </p>

      <h2>Contact</h2>
      <p>For privacy questions or abuse reports, contact the operator of this site.</p>
    </div>
  );
}
