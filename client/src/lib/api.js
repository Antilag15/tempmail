export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers['X-Inbox-Token'] = token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Network error — check your connection.');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  return data;
}

const enc = encodeURIComponent;

export const api = {
  domains: () => request('/domains'),
  createInbox: ({ username, domain } = {}) =>
    request('/inbox', { method: 'POST', body: { username: username || undefined, domain } }),
  getInbox: (address, token) => request(`/inbox/${enc(address)}`, { token }),
  deleteInbox: (address, token) => request(`/inbox/${enc(address)}`, { method: 'DELETE', token }),
  getMessage: (id, token) => request(`/message/${enc(id)}`, { token }),

  /** Downloads an attachment with the token header and saves it via a blob URL. */
  async downloadAttachment(id, attachment, token) {
    const res = await fetch(`/api/message/${enc(id)}/attachments/${attachment.index}`, {
      headers: { 'X-Inbox-Token': token },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(res.status, data.error || 'Download failed');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = attachment.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },
};
