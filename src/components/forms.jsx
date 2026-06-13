import React, { useState } from 'react';
import { CadIcon } from './ui.jsx';

// ── CadField ──────────────────────────────────────────────────────────────

export function CadField({ label, hint, children, htmlFor }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      {label && (
        <label htmlFor={htmlFor} style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>
          {label}
        </label>
      )}
      {children}
      {hint && (
        <span style={{ fontSize: 12, color: 'var(--ink-3)', lineHeight: 1.45 }}>{hint}</span>
      )}
    </div>
  );
}

// ── CadInput ──────────────────────────────────────────────────────────────

export function CadInput({ value, onChange, placeholder, icon, type = 'text', prefix, id }) {
  const [focus, setFocus] = useState(false);
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 9, padding: '0 13px',
      background: 'var(--surface-2)',
      border: '1px solid ' + (focus ? 'var(--accent)' : 'var(--border-strong)'),
      borderRadius: 10,
      boxShadow: focus ? '0 0 0 3px var(--accent-softer)' : 'none',
      transition: 'all .15s',
    }}>
      {icon && <CadIcon name={icon} size={16} style={{ color: 'var(--ink-3)' }} />}
      {prefix && <span style={{ fontSize: 13.5, color: 'var(--ink-3)' }}>{prefix}</span>}
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onChange={(e) => onChange && onChange(e.target.value)}
        style={{
          flex: 1, minWidth: 0, border: 'none', outline: 'none',
          background: 'transparent', padding: '10px 0',
          fontFamily: 'var(--font-ui)', fontSize: 13.5, color: 'var(--ink)',
        }}
      />
    </div>
  );
}

// ── CadTextarea ───────────────────────────────────────────────────────────

export function CadTextarea({ value, onChange, placeholder, rows = 3 }) {
  const [focus, setFocus] = useState(false);
  return (
    <textarea
      value={value}
      placeholder={placeholder}
      rows={rows}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      onChange={(e) => onChange && onChange(e.target.value)}
      style={{
        width: '100%', boxSizing: 'border-box', fontFamily: 'var(--font-ui)',
        fontSize: 13.5, color: 'var(--ink)', background: 'var(--surface-2)',
        border: '1px solid ' + (focus ? 'var(--accent)' : 'var(--border-strong)'),
        borderRadius: 10, padding: '10px 13px', outline: 'none',
        transition: 'border-color .15s, box-shadow .15s', resize: 'vertical', lineHeight: 1.5,
        boxShadow: focus ? '0 0 0 3px var(--accent-softer)' : 'none',
      }}
    />
  );
}

// ── CadToggle ─────────────────────────────────────────────────────────────

export function CadToggle({ value, onChange, size = 'md' }) {
  const w = size === 'sm' ? 36 : 42, h = size === 'sm' ? 21 : 24, k = h - 6;
  return (
    <button
      onClick={() => onChange(!value)}
      style={{
        width: w, height: h, borderRadius: 99, border: 'none', cursor: 'pointer', flexShrink: 0,
        background: value ? 'var(--accent)' : 'var(--border-strong)',
        padding: 3, transition: 'background .2s var(--ease)',
        display: 'flex', justifyContent: value ? 'flex-end' : 'flex-start', alignItems: 'center',
      }}
    >
      <span style={{
        width: k, height: k, borderRadius: 99, background: '#fff',
        boxShadow: '0 1px 3px rgba(0,0,0,.3)', transition: 'all .2s var(--ease)',
      }} />
    </button>
  );
}

// ── CadToggleRow ──────────────────────────────────────────────────────────

export function CadToggleRow({ label, desc, value, onChange, icon }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '13px 0' }}>
      {icon && (
        <div style={{
          width: 34, height: 34, borderRadius: 9, background: 'var(--surface-3)',
          color: 'var(--ink-2)', display: 'grid', placeItems: 'center', flexShrink: 0,
        }}>
          <CadIcon name={icon} size={17} />
        </div>
      )}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>{label}</div>
        {desc && (
          <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2, lineHeight: 1.45 }}>{desc}</div>
        )}
      </div>
      <CadToggle value={value} onChange={onChange} />
    </div>
  );
}

// ── CadSegment ────────────────────────────────────────────────────────────

export function CadSegment({ value, onChange, options, full }) {
  return (
    <div style={{
      display: 'inline-flex', gap: 4, background: 'var(--surface-3)', padding: 4,
      borderRadius: 11, width: full ? '100%' : 'fit-content',
    }}>
      {options.map((o) => {
        const key = typeof o === 'string' ? o : o.key;
        const label = typeof o === 'string' ? o : o.label;
        const active = value === key;
        return (
          <button
            key={key}
            onClick={() => onChange(key)}
            style={{
              flex: full ? 1 : 'none', display: 'inline-flex', alignItems: 'center',
              justifyContent: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
              border: 'none', cursor: 'pointer', fontFamily: 'var(--font-ui)',
              fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
              background: active ? 'var(--surface)' : 'transparent',
              color: active ? 'var(--ink)' : 'var(--ink-2)',
              boxShadow: active ? 'var(--shadow-sm)' : 'none', transition: 'all .15s',
            }}
          >
            {typeof o !== 'string' && o.icon && <CadIcon name={o.icon} size={15} />}
            {label}
          </button>
        );
      })}
    </div>
  );
}

// ── CadSelect ────────────────────────────────────────────────────────────

export function CadSelect({ value, onChange, options }) {
  return (
    <div style={{ position: 'relative' }}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: '100%', boxSizing: 'border-box', fontFamily: 'var(--font-ui)',
          fontSize: 13.5, color: 'var(--ink)', background: 'var(--surface-2)',
          border: '1px solid var(--border-strong)', borderRadius: 10, padding: '10px 36px 10px 13px',
          outline: 'none', appearance: 'none', cursor: 'pointer',
          transition: 'border-color .15s, box-shadow .15s',
        }}
      >
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <CadIcon
        name="chevD"
        size={16}
        style={{
          position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
          color: 'var(--ink-3)', pointerEvents: 'none',
        }}
      />
    </div>
  );
}

// ── CadChips ──────────────────────────────────────────────────────────────

export function CadChips({ values, onChange, placeholder = 'Add…', tone = 'neutral' }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const v = draft.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setDraft('');
  };
  const accent = tone === 'accent', danger = tone === 'danger';
  const bg = danger ? 'var(--danger-soft)' : accent ? 'var(--accent-soft)' : 'var(--surface-3)';
  const fg = danger ? 'var(--danger)' : accent ? 'var(--accent-ink)' : 'var(--ink)';
  return (
    <div style={{
      display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center', padding: 8,
      background: 'var(--surface-2)', border: '1px solid var(--border-strong)', borderRadius: 10,
    }}>
      {values.map((v) => (
        <span key={v} style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          padding: '5px 6px 5px 11px', borderRadius: 8,
          background: bg, color: fg, fontSize: 12.5, fontWeight: 600,
        }}>
          {v}
          <button
            onClick={() => onChange(values.filter((x) => x !== v))}
            style={{
              display: 'grid', placeItems: 'center', width: 16, height: 16,
              borderRadius: 5, border: 'none', background: 'transparent',
              color: 'inherit', cursor: 'pointer', opacity: .6,
            }}
          >
            <CadIcon name="x" size={12} stroke={2.2} />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
        style={{
          flex: 1, minWidth: 90, border: 'none', outline: 'none',
          background: 'transparent', padding: '5px 4px',
          fontFamily: 'var(--font-ui)', fontSize: 13, color: 'var(--ink)',
        }}
      />
    </div>
  );
}

// ── CadChoiceChips ────────────────────────────────────────────────────────

export function CadChoiceChips({ options, value, onChange, multi = true }) {
  const arr = multi ? (value || []) : [value];
  const toggle = (o) => {
    if (multi) onChange(arr.includes(o) ? arr.filter((x) => x !== o) : [...arr, o]);
    else onChange(o);
  };
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const sel = arr.includes(o);
        return (
          <button
            key={o}
            onClick={() => toggle(o)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              padding: '8px 14px', borderRadius: 99, cursor: 'pointer',
              fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 600, transition: 'all .15s',
              border: '1px solid ' + (sel ? 'var(--accent)' : 'var(--border-strong)'),
              background: sel ? 'var(--accent-soft)' : 'var(--surface)',
              color: sel ? 'var(--accent-ink)' : 'var(--ink-2)',
            }}
          >
            {sel && <CadIcon name="check" size={14} stroke={2.4} />}
            {o}
          </button>
        );
      })}
    </div>
  );
}

// ── CadSlider ─────────────────────────────────────────────────────────────

export function CadSlider({ value, onChange, min = 0, max = 100, step = 1, unit = '', labels }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-ink)' }}>{value}{unit}</span>
      </div>
      <div style={{ position: 'relative', height: 22, display: 'flex', alignItems: 'center' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 99, background: 'var(--surface-3)' }} />
        <div style={{ position: 'absolute', left: 0, width: pct + '%', height: 6, borderRadius: 99, background: 'var(--accent)' }} />
        <input
          type="range"
          min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="cad-range"
          style={{
            position: 'absolute', left: -2, right: -2, width: 'calc(100% + 4px)',
            margin: 0, background: 'transparent', cursor: 'pointer', height: 22,
          }}
        />
      </div>
      {labels && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 11.5, color: 'var(--ink-3)' }}>
          {labels.map((l) => <span key={l}>{l}</span>)}
        </div>
      )}
    </div>
  );
}

// ── CadBtn ────────────────────────────────────────────────────────────────

export function CadBtn({ children, variant = 'primary', size = 'md', icon, onClick, style, disabled }) {
  const base = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
    fontFamily: 'var(--font-ui)', fontWeight: 600, cursor: disabled ? 'default' : 'pointer',
    borderRadius: 10, border: '1px solid transparent', whiteSpace: 'nowrap',
    fontSize: size === 'sm' ? 13 : 14, padding: size === 'sm' ? '7px 12px' : '10px 16px',
    transition: 'all .15s var(--ease)', opacity: disabled ? 0.5 : 1, letterSpacing: '.005em',
  };
  const variants = {
    primary: { background: 'var(--accent)', color: 'var(--ink-on-accent)', boxShadow: 'var(--shadow-sm)' },
    soft:    { background: 'var(--accent-soft)', color: 'var(--accent-ink)' },
    ghost:   { background: 'transparent', color: 'var(--ink-2)', border: '1px solid var(--border)' },
    quiet:   { background: 'transparent', color: 'var(--ink-2)' },
    danger:  { background: 'var(--danger-soft)', color: 'var(--danger)' },
  };
  return (
    <button
      className="cad-btn"
      onClick={disabled ? undefined : onClick}
      style={{ ...base, ...(variants[variant] || variants.primary), ...style }}
    >
      {icon && <CadIcon name={icon} size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  );
}

// ── CadSettingCard ────────────────────────────────────────────────────────

export function CadSettingCard({ title, desc, icon, children }) {
  return (
    <div style={{
      padding: '20px 22px', borderRadius: 16, background: 'var(--surface)',
      border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 18 }}>
        {icon && (
          <div style={{
            width: 36, height: 36, borderRadius: 10, background: 'var(--accent-soft)',
            color: 'var(--accent)', display: 'grid', placeItems: 'center', flexShrink: 0,
          }}>
            <CadIcon name={icon} size={18} />
          </div>
        )}
        <div>
          <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: 'var(--ink)' }}>{title}</h3>
          {desc && <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.45 }}>{desc}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}
