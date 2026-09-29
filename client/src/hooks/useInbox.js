import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../lib/api.js';
import { loadInbox, saveInbox } from '../lib/storage.js';

const POLL_MS = 5000;

/**
 * Owns the current temporary inbox: creation, persistence in localStorage,
 * real-time updates over socket.io with a 5 s polling fallback, and expiry.
 */
export function useInbox({ onNotice } = {}) {
  const [inbox, setInbox] = useState(null); // { address, token, createdAt, expiresAt }
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [connected, setConnected] = useState(false);

  const inboxRef = useRef(null);
  const socketRef = useRef(null);
  const noticeRef = useRef(onNotice);
  noticeRef.current = onNotice;

  const notify = (msg, type) => noticeRef.current?.(msg, type);

  const activate = useCallback((next, initialMessages = []) => {
    inboxRef.current = next;
    saveInbox(next);
    setInbox(next);
    setMessages(initialMessages);
    setStatus('ready');
    setError(null);
    const socket = socketRef.current;
    if (socket?.connected) socket.emit('subscribe', { address: next.address, token: next.token });
  }, []);

  const create = useCallback(
    async (opts = {}) => {
      const created = await api.createInbox(opts);
      activate(created);
      return created;
    },
    [activate],
  );

  const refresh = useCallback(async ({ silent = false } = {}) => {
    const current = inboxRef.current;
    if (!current) return;
    if (!silent) setRefreshing(true);
    try {
      const data = await api.getInbox(current.address, current.token);
      if (inboxRef.current?.address !== current.address) return; // switched meanwhile
      setMessages(data.messages);
    } catch (err) {
      if (inboxRef.current?.address !== current.address) return;
      if (err.status === 404 || err.status === 403) {
        notify('Your inbox expired. Here is a fresh address.', 'info');
        await create().catch(() => {});
      } else if (!silent) {
        notify(err.message, 'error');
      }
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [create]);

  const remove = useCallback(async () => {
    const current = inboxRef.current;
    if (!current) return;
    inboxRef.current = null; // ignore our own "deleted" socket event
    try {
      await api.deleteInbox(current.address, current.token);
    } catch (err) {
      if (err.status !== 404) {
        inboxRef.current = current;
        throw err;
      }
    }
    await create();
  }, [create]);

  const markRead = useCallback((id) => {
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, seen: true } : m)));
  }, []);

  // Initial load: restore the saved inbox if it is still alive, otherwise make a new one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = loadInbox();
      try {
        if (saved && saved.expiresAt > Date.now()) {
          try {
            const data = await api.getInbox(saved.address, saved.token);
            if (!cancelled) activate({ ...saved, expiresAt: data.expiresAt }, data.messages);
            return;
          } catch (err) {
            if (err.status !== 404 && err.status !== 403) throw err;
          }
        }
        const created = await api.createInbox();
        if (!cancelled) activate(created);
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setError(err.message);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activate]);

  // Socket.io connection (one per page).
  useEffect(() => {
    const socket = io({ path: '/socket.io', transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const current = inboxRef.current;
      if (current) socket.emit('subscribe', { address: current.address, token: current.token });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));

    socket.on('message', (msg) => {
      if (msg.address !== inboxRef.current?.address) return;
      setMessages((list) => (list.some((m) => m.id === msg.id) ? list : [msg, ...list]));
      notify(`New email from ${msg.from?.name || msg.from?.address || 'unknown sender'}`, 'success');
    });

    socket.on('deleted', ({ address }) => {
      if (address !== inboxRef.current?.address) return;
      notify('This inbox was deleted in another tab.', 'info');
      inboxRef.current = null;
      create().catch(() => {});
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback polling whenever the socket is not connected.
  useEffect(() => {
    if (connected || status !== 'ready') return undefined;
    const timer = setInterval(() => refresh({ silent: true }), POLL_MS);
    return () => clearInterval(timer);
  }, [connected, status, refresh]);

  // When the TTL runs out, replace the inbox automatically.
  useEffect(() => {
    if (!inbox) return undefined;
    const ms = inbox.expiresAt - Date.now();
    const timer = setTimeout(() => {
      notify('Your inbox expired. Here is a fresh address.', 'info');
      create().catch((err) => notify(err.message, 'error'));
    }, Math.max(0, ms) + 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inbox?.address, inbox?.expiresAt, create]);

  return { inbox, messages, status, error, refreshing, connected, create, refresh, remove, markRead };
}
