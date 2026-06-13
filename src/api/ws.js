const WS_URL = 'ws://localhost:8765/ws';
const MAX_BACKOFF = 30000;

export function createWebSocket() {
  let ws = null;
  let listeners = [];
  let reconnectTimer = null;
  let backoff = 1000;
  let destroyed = false;

  function connect() {
    if (destroyed) return;

    try {
      ws = new WebSocket(WS_URL);
    } catch (e) {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      backoff = 1000; // reset on successful connection
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        listeners.forEach((fn) => {
          try { fn(msg); } catch (_) {}
        });
      } catch (_) {
        // ignore malformed messages
      }
    };

    ws.onerror = () => {
      // onerror always followed by onclose, handle reconnect there
    };

    ws.onclose = () => {
      ws = null;
      if (!destroyed) {
        scheduleReconnect();
      }
    };
  }

  function scheduleReconnect() {
    if (destroyed || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      backoff = Math.min(backoff * 2, MAX_BACKOFF);
      connect();
    }, backoff);
  }

  connect();

  return {
    subscribe(listener) {
      listeners.push(listener);
      return () => {
        listeners = listeners.filter((l) => l !== listener);
      };
    },
    disconnect() {
      destroyed = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (ws) {
        ws.close();
        ws = null;
      }
      listeners = [];
    },
  };
}
