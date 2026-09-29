// localStorage can throw (private mode, blocked storage) — never let it break the app.

const INBOX_KEY = 'tempmail.inbox';

export function loadInbox() {
  try {
    const raw = localStorage.getItem(INBOX_KEY);
    if (!raw) return null;
    const inbox = JSON.parse(raw);
    if (!inbox?.address || !inbox?.token || !inbox?.expiresAt) return null;
    return inbox;
  } catch {
    return null;
  }
}

export function saveInbox(inbox) {
  try {
    if (inbox) localStorage.setItem(INBOX_KEY, JSON.stringify(inbox));
    else localStorage.removeItem(INBOX_KEY);
  } catch {
    /* ignore */
  }
}

export function loadSetting(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}
