import React from 'react';

// ── Icon paths ─────────────────────────────────────────────────────────────

export const cadIconPaths = {
  gauge: '<path d="M12 13l4-4"/><circle cx="12" cy="13" r="1.6" fill="currentColor" stroke="none"/><path d="M4 18a8 8 0 1 1 16 0"/>',
  bolt: '<path d="M13 3 5 13h5l-1 8 8-10h-5z"/>',
  link: '<path d="M9 15l6-6"/><path d="M11 7l1-1a4 4 0 0 1 6 6l-1 1"/><path d="M13 17l-1 1a4 4 0 0 1-6-6l1-1"/>',
  doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h6"/><path d="M10 16h6"/>',
  pen: '<path d="M5 19l1-4L16 5l3 3L9 18z"/><path d="M14 7l3 3"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-3.5-3.5"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  check: '<path d="M5 12.5 10 17l9-10"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2 11 14.7l4.6-5.2"/>',
  spark: '<path d="M12 4l1.6 4.8L18 10l-4.4 1.2L12 16l-1.6-4.8L6 10l4.4-1.2z"/>',
  pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  building: '<path d="M5 21V5l7-2v18M12 21V9l6 2v10M9 8h0M9 12h0M9 16h0"/>',
  ext: '<path d="M14 5h5v5M19 5l-8 8M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  min: '<path d="M5 12h14"/>',
  max: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
  chevR: '<path d="M9 6l6 6-6 6"/>',
  chevD: '<path d="M6 9l6 6 6-6"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  warn: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17.5h0"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  filePlus: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M12 11v6M9 14h6"/>',
  send: '<path d="M21 4 3 11l7 2 2 7z"/><path d="M21 4 10 13"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  sliders: '<path d="M4 8h10M18 8h2M4 16h2M10 16h10"/><circle cx="16" cy="8" r="2"/><circle cx="8" cy="16" r="2"/>',
  key: '<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H21l-2 2.5M16 12v3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',
  moon: '<path d="M20 14a8 8 0 1 1-10-10 7 7 0 0 0 10 10z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.4 2.5 14.6 0 17M12 3.5c-2.5 2.4-2.5 14.6 0 17"/>',
  refresh: '<path d="M4 12a8 8 0 0 1 13.5-5.8L20 8M20 4v4h-4"/><path d="M20 12a8 8 0 0 1-13.5 5.8L4 16M4 20v-4h4"/>',
  dot: '<circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};

// ── CadIcon ───────────────────────────────────────────────────────────────

export function CadIcon({ name, size = 20, stroke = 1.7, style, className }) {
  const p = cadIconPaths[name] || '';
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0, ...style }}
      dangerouslySetInnerHTML={{ __html: p }}
    />
  );
}

// ── CadAvatar ─────────────────────────────────────────────────────────────

function cadCompanyTint(name) {
  const tints = ['#5B7C99', '#8A6FA8', '#9A6A4E', '#4E8A6F', '#A85E6F', '#6F73A8', '#A88B4E'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = ((h * 31) + name.charCodeAt(i)) >>> 0;
  return tints[h % tints.length];
}

export function CadAvatar({ name, size = 38 }) {
  const tint = cadCompanyTint(name || 'X');
  return (
    <div style={{
      width: size, height: size, borderRadius: 10, flexShrink: 0,
      background: `linear-gradient(160deg, ${tint}, color-mix(in srgb, ${tint} 78%, #000))`,
      color: '#fff', display: 'grid', placeItems: 'center',
      fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: size * 0.4,
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.18)', position: 'relative',
    }}>
      {(name || 'X')[0]}
    </div>
  );
}

// ── CadBoardTag ───────────────────────────────────────────────────────────

const CAD_BOARDS = {
  Seek:     { tint: '#E63946', label: 'Seek' },
  LinkedIn: { tint: '#2C68C4', label: 'LinkedIn' },
  Indeed:   { tint: '#2557A7', label: 'Indeed' },
};

export function CadBoardTag({ board }) {
  const b = CAD_BOARDS[board] || { tint: '#888', label: board };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', letterSpacing: '.01em',
    }}>
      <span style={{ width: 7, height: 7, borderRadius: 99, background: b.tint }} />
      {b.label}
    </span>
  );
}

// ── CadFitPill ────────────────────────────────────────────────────────────

export function CadFitPill({ value, size = 'md' }) {
  const tone = value >= 80 ? 'ok' : value >= 60 ? 'warn' : 'danger';
  const c = { ok: 'var(--ok)', warn: 'var(--warn)', danger: 'var(--danger)' }[tone];
  const bg = { ok: 'var(--ok-soft)', warn: 'var(--warn-soft)', danger: 'var(--danger-soft)' }[tone];
  const big = size === 'lg';
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: big ? '5px 11px' : '3px 9px', borderRadius: 99,
      background: bg, color: c, fontWeight: 700, whiteSpace: 'nowrap',
      fontSize: big ? 14 : 12, fontVariantNumeric: 'tabular-nums',
    }}>
      <CadIcon name="dot" size={big ? 11 : 9} />
      {value}% fit
    </span>
  );
}

// ── CadStatusBadge ────────────────────────────────────────────────────────

export function CadStatusBadge({ status, step }) {
  const map = {
    queued:           { c: 'var(--ink-2)', bg: 'var(--surface-3)', label: step || 'Queued' },
    reviewing:        { c: 'var(--info)', bg: 'var(--info-soft)', label: step || 'Reviewing' },
    tailoring:        { c: 'var(--accent-ink)', bg: 'var(--accent-soft)', label: step || 'Tailoring' },
    writing:          { c: 'var(--accent-ink)', bg: 'var(--accent-soft)', label: step || 'Writing' },
    submitting:       { c: 'var(--accent-ink)', bg: 'var(--accent-soft)', label: step || 'Submitting' },
    applied:          { c: 'var(--ok)', bg: 'var(--ok-soft)', label: 'Applied' },
    'needs-decision': { c: 'var(--warn)', bg: 'var(--warn-soft)', label: step || 'Needs you' },
    skipped:          { c: 'var(--ink-3)', bg: 'var(--surface-3)', label: 'Skipped' },
  };
  const s = map[status] || map.queued;
  const live = ['tailoring', 'writing', 'submitting', 'reviewing'].includes(status);
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px',
      borderRadius: 99, background: s.bg, color: s.c, fontWeight: 600, fontSize: 12,
    }}>
      {live && (
        <span className="cad-pulse" style={{ width: 7, height: 7, borderRadius: 99, background: s.c }} />
      )}
      {status === 'applied' && <CadIcon name="check" size={13} stroke={2.4} />}
      {status === 'needs-decision' && <CadIcon name="warn" size={13} stroke={2} />}
      {s.label}
    </span>
  );
}

// ── CadCard ───────────────────────────────────────────────────────────────

export function CadCard({ children, style, pad = 20, hover, onClick }) {
  return (
    <div
      onClick={onClick}
      className={hover ? 'cad-card-hover' : ''}
      style={{
        background: 'var(--surface)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)', padding: pad, boxShadow: 'var(--shadow-sm)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}
