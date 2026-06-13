import React, { useState } from 'react';
import { CadIcon } from './ui.jsx';

// ── CadMark ───────────────────────────────────────────────────────────────

export function CadMark({ size = 26, radius = 8 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: radius, flexShrink: 0,
      background: 'linear-gradient(155deg, var(--accent), color-mix(in srgb, var(--accent) 65%, #000))',
      display: 'grid', placeItems: 'center',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.22)',
    }}>
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none">
        <rect x="3" y="14" width="4" height="7" rx="2" fill="#fff" opacity="0.7" />
        <rect x="10" y="9" width="4" height="12" rx="2" fill="#fff" opacity="0.88" />
        <rect x="17" y="4" width="4" height="17" rx="2" fill="#fff" />
      </svg>
    </div>
  );
}

// ── CadWindowControls ─────────────────────────────────────────────────────

export function CadWindowControls() {
  const [hover, setHover] = useState(null);
  const btn = (key, children, danger) => (
    <div
      key={key}
      onMouseEnter={() => setHover(key)}
      onMouseLeave={() => setHover(null)}
      style={{
        width: 46, height: 40, display: 'grid', placeItems: 'center', cursor: 'default',
        color: hover === key && danger ? '#fff' : 'var(--ink-2)',
        background: hover === key
          ? (danger ? '#E5484D' : 'color-mix(in srgb, var(--ink) 9%, transparent)')
          : 'transparent',
        transition: 'background .12s',
      }}
    >
      {children}
    </div>
  );
  return (
    <div style={{ display: 'flex', WebkitAppRegion: 'no-drag' }}>
      {btn('min', <CadIcon name="min" size={16} stroke={1.6} />)}
      {btn('max', <CadIcon name="max" size={13} stroke={1.6} />)}
      {btn('close', <CadIcon name="x" size={15} stroke={1.7} />, true)}
    </div>
  );
}

// ── CadTitleBar ───────────────────────────────────────────────────────────

export function CadTitleBar({ running, notifUnread = 0, onNotif, onOnboarding }) {
  return (
    <div style={{
      height: 40, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      background: 'var(--titlebar)', borderBottom: '1px solid var(--border)',
      paddingLeft: 12, flexShrink: 0, userSelect: 'none',
      WebkitAppRegion: 'drag',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <CadMark size={20} radius={6} />
        <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--ink)', letterSpacing: '.01em' }}>Cadence</span>
        <span style={{ color: 'var(--border-strong)', fontSize: 12 }}>·</span>
        <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>Job Application Autopilot</span>
        {running && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 6,
            padding: '2px 9px', borderRadius: 99, background: 'var(--ok-soft)',
            color: 'var(--ok)', fontSize: 11, fontWeight: 600,
          }}>
            <span className="cad-pulse" style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--ok)' }} />
            Running
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, WebkitAppRegion: 'no-drag' }}>
        {onOnboarding && (
          <button
            onClick={onOnboarding}
            title="Setup wizard"
            className="cad-step"
            style={{
              height: 30, padding: '0 11px', borderRadius: 8, border: '1px solid var(--border)',
              background: 'var(--surface-2)', color: 'var(--ink-3)', cursor: 'pointer',
              fontSize: 12, fontWeight: 600, fontFamily: 'var(--font-ui)',
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            <CadIcon name="spark" size={14} /> Setup
          </button>
        )}
        <button
          onClick={onNotif}
          title="Notifications"
          className="cad-step"
          style={{
            position: 'relative', width: 34, height: 34, borderRadius: 8, border: 'none',
            background: 'transparent', color: 'var(--ink-3)', cursor: 'pointer',
            display: 'grid', placeItems: 'center',
          }}
        >
          <CadIcon name="spark" size={18} />
          {notifUnread > 0 && (
            <span style={{
              position: 'absolute', top: 5, right: 5, width: 8, height: 8, borderRadius: 99,
              background: 'var(--danger)', border: '2px solid var(--titlebar)',
            }} />
          )}
        </button>
      </div>
      <CadWindowControls />
    </div>
  );
}

// ── Navigation items ──────────────────────────────────────────────────────

export const CAD_NAV = [
  { key: 'dashboard',   label: 'Dashboard',      icon: 'gauge'     },
  { key: 'automatic',   label: 'Automatic',      icon: 'bolt'      },
  { key: 'manual',      label: 'Manual apply',   icon: 'link'      },
  { key: 'resume',      label: 'Résumé',          icon: 'doc'       },
  { key: 'cover',       label: 'Cover letters',  icon: 'pen'       },
  { key: 'history',     label: 'History',        icon: 'clock'     },
  { key: 'analytics',   label: 'Analytics',      icon: 'briefcase' },
  { key: 'livebrowser', label: 'Live browser',   icon: 'globe'     },
];

// ── CadSidebar ────────────────────────────────────────────────────────────

export function CadSidebar({ screen, setScreen, running, counts, onApiClick, apiStatus, userName, userInitials }) {
  return (
    <div style={{
      width: 244, flexShrink: 0, background: 'var(--canvas)', borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', padding: '14px 12px',
    }}>
      <div style={{ padding: '6px 8px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <CadMark size={30} />
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 17, color: 'var(--ink)', lineHeight: 1 }}>Cadence</div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>Apply at the right pace</div>
        </div>
      </div>

      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {CAD_NAV.map((item) => {
          const active = screen === item.key;
          const badge = counts && counts[item.key];
          return (
            <button
              key={item.key}
              onClick={() => setScreen(item.key)}
              className="cad-nav-item"
              style={{
                display: 'flex', alignItems: 'center', gap: 11, padding: '9px 11px', borderRadius: 10,
                border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%',
                fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: active ? 600 : 500,
                color: active ? 'var(--accent-ink)' : 'var(--ink-2)',
                background: active ? 'var(--accent-soft)' : 'transparent',
                transition: 'all .14s var(--ease)', position: 'relative',
              }}
            >
              {active && (
                <span style={{
                  position: 'absolute', left: 0, top: 9, bottom: 9,
                  width: 3, borderRadius: 99, background: 'var(--accent)',
                }} />
              )}
              <CadIcon name={item.icon} size={18} stroke={active ? 1.9 : 1.7} />
              <span style={{ flex: 1 }}>{item.label}</span>
              {badge ? (
                <span style={{
                  minWidth: 20, height: 20, padding: '0 6px', borderRadius: 99,
                  background: active ? 'var(--accent)' : 'var(--surface-3)',
                  color: active ? 'var(--ink-on-accent)' : 'var(--ink-2)',
                  fontSize: 11.5, fontWeight: 700, display: 'grid', placeItems: 'center',
                }}>{badge}</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div style={{ flex: 1 }} />

      {/* API / engine status */}
      <button
        onClick={onApiClick}
        className="cad-card-hover"
        style={{
          margin: '0 2px 10px', padding: '11px 12px', borderRadius: 12,
          width: 'calc(100% - 4px)', background: 'var(--surface)', border: '1px solid var(--border)',
          cursor: 'pointer', textAlign: 'left',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--ink)', fontWeight: 600 }}>
          <CadIcon name="key" size={15} style={{ color: apiStatus?.connected ? 'var(--ok)' : 'var(--ink-3)' }} />
          <span>{apiStatus?.connected ? 'API connected' : 'API not connected'}</span>
          <span style={{ flex: 1 }} />
          <CadIcon name="chevR" size={14} style={{ color: 'var(--ink-3)' }} />
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 6, lineHeight: 1.4 }}>
          {apiStatus?.model || 'Claude Sonnet 4.6'} · your key
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-2)', marginTop: 2, fontWeight: 600 }}>
          ${(apiStatus?.todaySpend || 0).toFixed(2)} spent today
        </div>
      </button>

      <button
        onClick={() => setScreen('settings')}
        className="cad-nav-item"
        style={{
          display: 'flex', alignItems: 'center', gap: 11, padding: '8px 10px', borderRadius: 12,
          border: '1px solid var(--border)', cursor: 'pointer', textAlign: 'left', width: '100%',
          background: screen === 'settings' ? 'var(--surface-3)' : 'var(--surface)', transition: 'all .14s',
        }}
      >
        <div style={{
          width: 30, height: 30, borderRadius: 8, flexShrink: 0, display: 'grid', placeItems: 'center',
          background: 'color-mix(in srgb, var(--accent) 18%, var(--surface-3))', color: 'var(--accent-ink)',
          fontWeight: 700, fontSize: 12, fontFamily: 'var(--font-display)',
        }}>
          {userInitials || 'U'}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {userName || 'User'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>Settings & preferences</div>
        </div>
        <CadIcon name="gear" size={16} style={{ color: 'var(--ink-3)' }} />
      </button>
    </div>
  );
}
