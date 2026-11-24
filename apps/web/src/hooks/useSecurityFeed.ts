import { useEffect, useRef, useState } from 'react';
import { WS_BASE } from '../lib/api';

export interface FeedMessage {
  type: string;
  simulated?: boolean;
  event?: any;
  risk?: any;
  incident?: any;
  timeline?: any[];
}

export function useSecurityFeed(onMessage: (msg: FeedMessage) => void) {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage;

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let heartbeatTimer: ReturnType<typeof setInterval>;
    let cancelled = false;
    let backoffDelay = 1000;
    const MAX_BACKOFF = 10000;

    // Deduplication tracker: Set of recent message keys with timestamp
    const recentMessageKeys = new Map<string, number>();
    const DEDUP_WINDOW_MS = 2500;

    function cleanupRecentKeys() {
      const now = Date.now();
      for (const [key, ts] of recentMessageKeys.entries()) {
        if (now - ts > DEDUP_WINDOW_MS) {
          recentMessageKeys.delete(key);
        }
      }
    }

    function connect() {
      if (cancelled) return;

      const token = localStorage.getItem('confidex_token');
      if (!token) {
        // Wait for user authentication before connecting
        setConnected(false);
        reconnectTimer = setTimeout(connect, 3000);
        return;
      }

      // Append auth token query parameter
      const url = new URL(WS_BASE);
      url.searchParams.set('token', token);

      try {
        ws = new WebSocket(url.toString());

        ws.onopen = () => {
          if (cancelled) {
            ws?.close();
            return;
          }
          setConnected(true);
          backoffDelay = 1000; // Reset backoff on successful connection

          // Send heartbeat ping every 30s
          clearInterval(heartbeatTimer);
          heartbeatTimer = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              try {
                ws.send('ping');
              } catch {
                // Ignore transient write errors
              }
            }
          }, 30000);
        };

        ws.onclose = (event) => {
          setConnected(false);
          clearInterval(heartbeatTimer);

          if (!cancelled) {
            // If closed due to invalid credentials (WS_1008), don't immediately spin
            const delay = event.code === 1008 ? 5000 : backoffDelay;
            reconnectTimer = setTimeout(connect, delay);
            backoffDelay = Math.min(backoffDelay * 2, MAX_BACKOFF);
          }
        };

        ws.onerror = () => {
          ws?.close();
        };

        ws.onmessage = (evt) => {
          try {
            cleanupRecentKeys();
            const data: FeedMessage = JSON.parse(evt.data);

            // Generate deduplication key
            const msgKey =
              data.type +
              ':' +
              (data.event?.id || data.event?.event_id || data.incident?.id || JSON.stringify(data));

            if (recentMessageKeys.has(msgKey)) {
              return; // Skip duplicate frame
            }
            recentMessageKeys.set(msgKey, Date.now());

            handlerRef.current(data);
          } catch {
            // Ignore unparseable or heartbeat frames
          }
        };
      } catch (err) {
        setConnected(false);
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, backoffDelay);
          backoffDelay = Math.min(backoffDelay * 2, MAX_BACKOFF);
        }
      }
    }

    connect();

    // Reconnect when browser comes back online
    const handleOnline = () => {
      if (!connected && !cancelled) {
        connect();
      }
    };
    window.addEventListener('online', handleOnline);

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer);
      clearInterval(heartbeatTimer);
      window.removeEventListener('online', handleOnline);
      if (ws) {
        ws.close();
      }
    };
  }, []);

  return { connected };
}
