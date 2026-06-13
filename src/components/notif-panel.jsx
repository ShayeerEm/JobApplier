import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { CadIcon } from './ui.jsx';
import useStore from '../store/index.js';

const NOTIF_META = {
  warn:  { icon: 'warn',        bg: 'var(--warn-soft)',    c: 'var(--warn)'   },
  ok:    { icon: 'checkCircle', bg: 'var(--ok-soft)',      c: 'var(--ok)'     },
  info:  { icon: 'spark',       bg: 'var(--info-soft)',    c: 'var(--info)'   },
  error: { icon: 'x',           bg: 'var(--danger-soft)',  c: 'var(--danger)' },
};

export function CadNotifPanel({ open, onClose, mode, theme }) {
  const { notifications } = useStore();
  const [read, setRead] = useState(new Set());
  const [filter, setFilter] = useState('all');

  // Portal element
  const [portalEl] = useState(() => {
    const el = document.createElement('div');
    el.id = 'cad-notif-portal';
    document.body.appendChild(el);
    return el;
  });

  useEffect(() => () => {
    if (portalEl.parentNode) portalEl.parentNode.removeChild(portalEl);
  }, [portalEl]);

  const unreadCount = notifications.filter((n) => n.unread && !read.has(n.id)).length;
  const markAll = () => setRead(new Set(notifications.map((n) => n.id)));

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return n.unread && !read.has(n.id);
    if (filter === 'flags') return n.kind === 'warn';
    return true;
  });

  const panel = (
    <div data-mode={mode} data-theme={theme} style={{ fontFamily: 'var(--font-ui)' }}>
      {open && <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 49 }} />}
      <div style={{
        position: 'fixed', top: 40, right: 0, bottom: 0, width: 380, zIndex: 50,
        background: 'var(--surface)', borderLeft: '1px solid var(--border)',
        boxShadow: '-12px 0 40px -16px rgba(0,0,0,.22)',
        display: 'flex', flexDirection: 'column',
        transform: open ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform .22s var(--ease)',
        pointerEvents: open ? 'auto' : 'none',
      }}>
        {/* header */}
        <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 600, color: 'var(--ink)' }}>Notifications</span>
              {unreadCount > 0 && (
                <span style={{ minWidth: 20, height: 20, padding: '0 6px', borderRadius: 99, background: 'var(--accent)', color: 'var(--ink-on-accent)', fontSize: 11.5, fontWeight: 700, display: 'grid', placeItems: 'center' }}>
                  {unreadCount}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {unreadCount > 0 && (
                <button onClick={markAll} style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-ink)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px' }}>
                  Mark all read
                </button>
              )}
              <button onClick={onClose} className="cad-step" style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-3)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                <CadIcon name="x" size={15} />
              </button>
            </div>
          </div>
          {/* filter tabs */}
          <div style={{ display: 'flex', gap: 4, background: 'var(--surface-3)', padding: 3, borderRadius: 9 }}>
            {[['all', 'All'], ['unread', 'Unread'], ['flags', 'Flags']].map(([k, lbl]) => (
              <button key={k} onClick={() => setFilter(k)} style={{
                flex: 1, padding: '5px 0', borderRadius: 7, border: 'none', cursor: 'pointer',
                fontFamily: 'var(--font-ui)', fontSize: 12.5, fontWeight: 600,
                background: filter === k ? 'var(--surface)' : 'transparent',
                color: filter === k ? 'var(--ink)' : 'var(--ink-3)',
                boxShadow: filter === k ? 'var(--shadow-sm)' : 'none',
              }}>{lbl}</button>
            ))}
          </div>
        </div>

        {/* list */}
        <div className="cad-scroll" style={{ flex: 1, overflowY: 'auto', padding: '10px 0' }}>
          {filtered.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
              All caught up ✓
            </div>
          )}
          {filtered.map((n) => {
            const m = NOTIF_META[n.kind] || NOTIF_META.info;
            const isUnread = n.unread && !read.has(n.id);
            return (
              <div
                key={n.id}
                onClick={() => setRead((r) => new Set([...r, n.id]))}
                style={{
                  display: 'flex', gap: 12, padding: '13px 18px', cursor: 'pointer',
                  background: isUnread ? 'var(--accent-softer)' : 'transparent',
                  borderLeft: '3px solid ' + (isUnread ? 'var(--accent)' : 'transparent'),
                  transition: 'background .15s',
                }}
              >
                <div style={{ width: 32, height: 32, borderRadius: 9, flexShrink: 0, display: 'grid', placeItems: 'center', background: m.bg, color: m.c }}>
                  <CadIcon name={m.icon} size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: isUnread ? 700 : 600, color: 'var(--ink)', lineHeight: 1.3, flex: 1 }}>{n.title}</span>
                    <span style={{ fontSize: 11, color: 'var(--ink-3)', flexShrink: 0 }}>{n.time}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>{n.body}</div>
                  {n.action && (
                    <button
                      style={{ marginTop: 8, padding: '5px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 12, fontWeight: 700, color: 'var(--accent-ink)', cursor: 'pointer', fontFamily: 'var(--font-ui)' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {n.action} →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* footer */}
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border)', flexShrink: 0 }}>
          <button style={{ width: '100%', padding: '9px 0', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', cursor: 'pointer', fontFamily: 'var(--font-ui)' }}>
            Notification settings →
          </button>
        </div>
      </div>
    </div>
  );

  return ReactDOM.createPortal(panel, portalEl);
}
