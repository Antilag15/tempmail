export default function Terms() {
  return (
    <div className="prose-page mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm">Last updated: {new Date(2026, 8, 29).toLocaleDateString()}</p>

      <h2>1. The service</h2>
      <p>
        This site provides free, disposable, receive-only email addresses. Inboxes and their contents are deleted automatically
        after a short period. The service is provided “as is”, without any warranty of availability, delivery or accuracy.
      </p>

      <h2>2. Acceptable use</h2>
      <p>You agree not to use the service to:</p>
      <ul>
        <li>break any law or help anyone else do so;</li>
        <li>commit fraud, impersonation, or abuse of other services’ free trials or promotions in violation of their terms;</li>
        <li>receive illegal content, or harass, threaten or harm others;</li>
        <li>attempt to disrupt, overload, scrape or gain unauthorised access to the service or other people’s inboxes.</li>
      </ul>

      <h2>3. No important accounts</h2>
      <p>
        Temporary addresses expire and cannot be recovered. Do not use them for banking, work, government, or any account you
        may need to access again. We are not responsible for loss of access to accounts registered with a temporary address.
      </p>

      <h2>4. Content</h2>
      <p>
        We do not review incoming emails and are not responsible for their content. Attachments are provided as received —
        only open files from senders you trust.
      </p>

      <h2>5. Limits</h2>
      <p>
        Messages over 5 MB are rejected, each inbox keeps a limited number of recent messages, and requests are rate-limited.
        We may block addresses, domains or IPs that abuse the service.
      </p>

      <h2>6. Changes</h2>
      <p>We may update these terms or change or stop the service at any time. Continued use means you accept the current terms.</p>
    </div>
  );
}
