import React, { useState } from 'react';
import { CadIcon } from './ui.jsx';
import { CadBtn } from './forms.jsx';
import { updateSettings, uploadResume } from '../api/client.js';
import useStore from '../store/index.js';

const CAD_OB_STEPS = [
  { key: 'welcome',  label: 'Welcome',     icon: 'gauge'   },
  { key: 'resume',   label: 'Résumé',      icon: 'doc'     },
  { key: 'prefs',    label: 'Preferences', icon: 'sliders' },
  { key: 'api',      label: 'API key',     icon: 'key'     },
  { key: 'go',       label: 'Launch',      icon: 'bolt'    },
];

const SENIORITIES = ['Intern', 'Junior', 'Mid', 'Senior', 'Lead', 'Principal', 'Director'];
const WORK_TYPES  = ['Full-time', 'Part-time', 'Casual', 'Contract', 'Freelance'];
const ARRANGEMENTS = ['On-site', 'Hybrid', 'Remote'];
const MODELS      = ['Claude Sonnet 4.6', 'Claude Sonnet 3.7', 'Claude Opus 4.6', 'Claude Haiku 4.6'];
const INDUSTRIES  = ['Software / SaaS', 'Fintech', 'Health tech', 'E-commerce', 'Media', 'Education', 'Government', 'Consulting', 'Gaming'];
const LOCATIONS   = ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Canberra', 'Remote (AU)', 'Remote (Global)'];

function ChipGroup({ label, options, selected, onToggle }) {
  return (
    <div style={{ marginBottom: 18 }}>
      {label && <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', marginBottom: 8 }}>{label}</div>}
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
        {options.map((o) => {
          const sel = selected.includes(o);
          return (
            <button
              key={o}
              onClick={() => onToggle(o)}
              style={{
                padding: '7px 13px', borderRadius: 99, cursor: 'pointer',
                fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 600,
                border: '1px solid ' + (sel ? 'var(--accent)' : 'var(--border-strong)'),
                background: sel ? 'var(--accent-soft)' : 'var(--surface-2)',
                color: sel ? 'var(--accent-ink)' : 'var(--ink-2)',
                transition: 'all .13s var(--ease)',
              }}
            >
              {sel && '✓ '}{o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CadOnboarding({ onFinish }) {
  const [step, setStep] = useState(0);
  const [drag, setDrag] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const { setSettings, setShowOnboarding } = useStore();

  const [ob, setOb] = useState({
    name: '', email: '', location: '',
    resumeName: '',
    roles: [], seniority: 'Mid', workType: [], arrangement: [],
    payMin: 90, payMax: 150,
    locations: [], industries: [], exclude: [],
    apiKey: '', model: 'Claude Sonnet 4.6',
  });
  const set = (k, v) => setOb((p) => ({ ...p, [k]: v }));

  function toggleArr(key, val) {
    set(key, ob[key].includes(val) ? ob[key].filter((x) => x !== val) : [...ob[key], val]);
  }

  const canNext = () => {
    if (step === 0) return ob.name.trim().length > 0;
    if (step === 1) return !!ob.resumeName;
    if (step === 2) return ob.roles.length > 0 && ob.workType.length > 0;
    if (step === 3) return ob.apiKey.trim().length > 10;
    return true;
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const settingsData = {
        name: ob.name,
        email: ob.email,
        location: ob.location,
        roles: ob.roles,
        seniority: ob.seniority,
        workType: ob.workType,
        arrangement: ob.arrangement,
        payMin: ob.payMin,
        payMax: ob.payMax,
        locations: ob.locations,
        industries: ob.industries,
        exclude: ob.exclude,
        apiKey: ob.apiKey,
        model: ob.model,
      };
      const saved = await updateSettings(settingsData);
      setSettings(saved || settingsData);

      if (resumeFile) {
        try { await uploadResume(resumeFile); } catch (_) {}
      }
    } catch (e) {
      // Still finish onboarding even if save fails
    } finally {
      setSaving(false);
      onFinish();
    }
  };

  const stepContent = {
    welcome: (
      <div>
        <div style={{ width: 64, height: 64, borderRadius: 18, background: 'linear-gradient(145deg, var(--accent), color-mix(in srgb, var(--accent) 55%, #000))', display: 'grid', placeItems: 'center', margin: '0 0 22px', boxShadow: 'var(--shadow-md)' }}>
          <svg width={36} height={36} viewBox="0 0 24 24" fill="none">
            <rect x="3" y="14" width="4" height="7" rx="2" fill="#fff" opacity="0.7" />
            <rect x="10" y="9" width="4" height="12" rx="2" fill="#fff" opacity="0.88" />
            <rect x="17" y="4" width="4" height="17" rx="2" fill="#fff" />
          </svg>
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 600, color: 'var(--ink)', margin: '0 0 10px', letterSpacing: '-.01em' }}>Welcome to Cadence</h1>
        <p style={{ fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.65, margin: '0 0 28px', maxWidth: 420 }}>Apply for jobs at a human pace — thoughtfully, at scale. Let's get you set up in about 3 minutes.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 28 }}>
          {['Bring your own API key — you pay only for what you use', 'Your data stays on your machine, always', 'Cadence applies on your behalf, never without your consent'].map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--ok-soft)', color: 'var(--ok)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <CadIcon name="check" size={14} stroke={2.5} />
              </div>
              <span style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{f}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', display: 'block', marginBottom: 7 }}>Your full name</label>
            <input value={ob.name} onChange={(e) => set('name', e.target.value)} placeholder="Your Name"
              style={{ width: '100%', padding: '11px 13px', borderRadius: 11, border: '1px solid var(--border-strong)', background: 'var(--surface-2)', fontSize: 14, color: 'var(--ink)', fontFamily: 'var(--font-ui)', outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', display: 'block', marginBottom: 7 }}>Email</label>
            <input value={ob.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com"
              style={{ width: '100%', padding: '11px 13px', borderRadius: 11, border: '1px solid var(--border-strong)', background: 'var(--surface-2)', fontSize: 14, color: 'var(--ink)', fontFamily: 'var(--font-ui)', outline: 'none', boxSizing: 'border-box' }} />
          </div>
        </div>
      </div>
    ),

    resume: (
      <div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600, color: 'var(--ink)', margin: '0 0 8px' }}>Upload your résumé</h2>
        <p style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6, margin: '0 0 24px' }}>Any format works — PDF, DOCX, or plain text. Cadence will parse it into structured categories you can review and edit.</p>
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault(); setDrag(false);
            const f = e.dataTransfer.files[0];
            if (f) { setResumeFile(f); set('resumeName', f.name); }
          }}
          style={{
            borderRadius: 16, border: '2px dashed ' + (drag ? 'var(--accent)' : ob.resumeName ? 'var(--ok)' : 'var(--border-strong)'),
            background: drag ? 'var(--accent-softer)' : ob.resumeName ? 'var(--ok-soft)' : 'var(--surface-2)',
            padding: '38px 28px', textAlign: 'center', cursor: 'pointer', transition: 'all .18s var(--ease)',
          }}
        >
          {ob.resumeName ? (
            <div>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--ok)', color: '#fff', display: 'grid', placeItems: 'center', margin: '0 auto 12px' }}>
                <CadIcon name="checkCircle" size={26} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>{ob.resumeName}</div>
              <div style={{ fontSize: 12.5, color: 'var(--ok)', marginTop: 4 }}>Ready to parse</div>
              <button onClick={() => { set('resumeName', ''); setResumeFile(null); }} style={{ marginTop: 12, fontSize: 12.5, fontWeight: 600, color: 'var(--ink-3)', background: 'none', border: 'none', cursor: 'pointer' }}>Remove</button>
            </div>
          ) : (
            <div>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
                <CadIcon name="filePlus" size={24} />
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--ink)' }}>Drop your résumé here</div>
              <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 5 }}>PDF, DOCX, DOC, or .txt · any format</div>
              <label style={{ display: 'inline-block', marginTop: 16, padding: '9px 18px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border-strong)', fontSize: 13.5, fontWeight: 600, color: 'var(--ink-2)', cursor: 'pointer' }}>
                Browse files
                <input type="file" accept=".pdf,.docx,.doc,.txt" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) { setResumeFile(f); set('resumeName', f.name); } }} />
              </label>
            </div>
          )}
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--ink-3)', margin: '12px 0 0', lineHeight: 1.5 }}>Cadence reads every section automatically and lets you review before it applies to anything.</p>
      </div>
    ),

    prefs: (
      <div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600, color: 'var(--ink)', margin: '0 0 8px' }}>Set your preferences</h2>
        <p style={{ fontSize: 14, color: 'var(--ink-2)', margin: '0 0 22px' }}>Cadence uses these to find matching roles and judge how good a fit each one is.</p>
        <div style={{ marginBottom: 18 }}>
          <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', display: 'block', marginBottom: 7 }}>Roles you want (type &amp; press Enter)</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '9px 12px', borderRadius: 11, border: '1px solid var(--border-strong)', background: 'var(--surface-2)', minHeight: 44, alignItems: 'center' }}>
            {ob.roles.map((r) => (
              <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 99, background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontSize: 12.5, fontWeight: 600 }}>
                {r}
                <button onClick={() => set('roles', ob.roles.filter((x) => x !== r))} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--accent-ink)', lineHeight: 1 }}>×</button>
              </span>
            ))}
            <input
              placeholder="e.g. Frontend Engineer"
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ',') && e.target.value.trim()) {
                  set('roles', [...ob.roles, e.target.value.trim()]);
                  e.target.value = '';
                  e.preventDefault();
                }
              }}
              style={{ flex: 1, minWidth: 120, border: 'none', outline: 'none', background: 'transparent', fontSize: 13.5, color: 'var(--ink)', fontFamily: 'var(--font-ui)' }}
            />
          </div>
        </div>
        <ChipGroup label="Seniority level" options={SENIORITIES} selected={[ob.seniority]} onToggle={(v) => set('seniority', v)} />
        <ChipGroup label="Work type" options={WORK_TYPES} selected={ob.workType} onToggle={(v) => toggleArr('workType', v)} />
        <ChipGroup label="Arrangement" options={ARRANGEMENTS} selected={ob.arrangement} onToggle={(v) => toggleArr('arrangement', v)} />
        <ChipGroup label="Preferred locations" options={LOCATIONS} selected={ob.locations} onToggle={(v) => toggleArr('locations', v)} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
          {[['Salary min ($k/yr)', 'payMin', 40, 300], ['Salary max ($k/yr)', 'payMax', 40, 300]].map(([lbl, key, min, max]) => (
            <div key={key}>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', display: 'block', marginBottom: 7 }}>{lbl} — ${ob[key]}k</label>
              <input type="range" className="cad-range" min={min} max={max} step={5} value={ob[key]} onChange={(e) => set(key, +e.target.value)}
                style={{ width: '100%', height: 6, borderRadius: 99, cursor: 'pointer', background: 'transparent' }} />
            </div>
          ))}
        </div>
        <ChipGroup label="Industries" options={INDUSTRIES} selected={ob.industries} onToggle={(v) => toggleArr('industries', v)} />
      </div>
    ),

    api: (
      <div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600, color: 'var(--ink)', margin: '0 0 8px' }}>Connect your AI provider</h2>
        <p style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6, margin: '0 0 24px' }}>Cadence uses your own API key, so you only pay for what you use. Your key is stored encrypted on your machine and never shared.</p>
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', display: 'block', marginBottom: 7 }}>AI model</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {MODELS.map((m) => (
              <button key={m} onClick={() => set('model', m)} style={{
                padding: '7px 13px', borderRadius: 10, border: '1px solid ' + (ob.model === m ? 'var(--accent)' : 'var(--border-strong)'),
                background: ob.model === m ? 'var(--accent-soft)' : 'var(--surface-2)',
                color: ob.model === m ? 'var(--accent-ink)' : 'var(--ink-2)',
                fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-ui)', transition: 'all .13s',
              }}>{m}</button>
            ))}
          </div>
        </div>
        <div style={{ marginBottom: 18 }}>
          <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-2)', display: 'block', marginBottom: 7 }}>API key</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 13px', borderRadius: 11, border: '1px solid ' + (ob.apiKey.length > 10 ? 'var(--ok)' : 'var(--border-strong)'), background: 'var(--surface-2)' }}>
            <CadIcon name="lock" size={16} style={{ color: ob.apiKey.length > 10 ? 'var(--ok)' : 'var(--ink-3)', flexShrink: 0 }} />
            <input value={ob.apiKey} onChange={(e) => set('apiKey', e.target.value)} type="password"
              placeholder="sk-ant-api03-…"
              style={{ flex: 1, padding: '12px 0', border: 'none', outline: 'none', background: 'transparent', fontSize: 14, color: 'var(--ink)', fontFamily: 'var(--font-ui)' }} />
            {ob.apiKey.length > 10 && <CadIcon name="checkCircle" size={18} style={{ color: 'var(--ok)', flexShrink: 0 }} />}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 18 }}>
          {[
            { icon: 'lock', t: 'Stored locally', d: 'Encrypted on your machine. Never uploaded.' },
            { icon: 'cash', t: '~$0.03/application', d: 'With caching enabled. You set the monthly cap.' },
            { icon: 'shield', t: 'No middleman', d: 'Calls go directly from your computer to the provider.' },
          ].map((f) => (
            <div key={f.t} style={{ padding: '14px', borderRadius: 12, background: 'var(--surface-3)', border: '1px solid var(--border)' }}>
              <CadIcon name={f.icon} size={18} style={{ color: 'var(--accent)', marginBottom: 8 }} />
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink)' }}>{f.t}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 3, lineHeight: 1.4 }}>{f.d}</div>
            </div>
          ))}
        </div>
        <div style={{ padding: '13px 16px', borderRadius: 11, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <CadIcon name="ext" size={16} style={{ color: 'var(--info)' }} />
          <span style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>Don't have a key? <a href="https://console.anthropic.com" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-ink)', fontWeight: 600, textDecoration: 'none' }}>Get one from Anthropic →</a></span>
        </div>
      </div>
    ),

    go: (
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 72, height: 72, borderRadius: 22, background: 'linear-gradient(145deg, var(--ok), color-mix(in srgb, var(--ok) 60%, #000))', display: 'grid', placeItems: 'center', margin: '0 auto 22px', boxShadow: 'var(--shadow-lg)' }}>
          <CadIcon name="bolt" size={36} style={{ color: '#fff' }} />
        </div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 600, color: 'var(--ink)', margin: '0 0 10px' }}>You're all set, {ob.name.split(' ')[0] || 'there'}!</h2>
        <p style={{ fontSize: 14.5, color: 'var(--ink-2)', lineHeight: 1.65, margin: '0 auto 28px', maxWidth: 400 }}>Cadence will start quietly finding roles that match your preferences and apply at the pace you set. You're always in control.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 380, margin: '0 auto 28px', textAlign: 'left' }}>
          {[
            { icon: 'doc', label: 'Résumé uploaded', val: ob.resumeName || '—' },
            { icon: 'sliders', label: 'Roles', val: ob.roles.join(', ') || '—' },
            { icon: 'cash', label: 'Pay range', val: `$${ob.payMin}k – $${ob.payMax}k` },
            { icon: 'key', label: 'Model', val: ob.model },
          ].map((row) => (
            <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <CadIcon name={row.icon} size={15} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{row.label}</span>
                <div style={{ fontSize: 13, color: 'var(--ink)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.val}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  };

  const isLast = step === CAD_OB_STEPS.length - 1;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 70, display: 'grid', placeItems: 'center', padding: 28,
      background: 'color-mix(in srgb, var(--ink) 54%, transparent)', backdropFilter: 'blur(6px)',
      animation: 'cadFade .2s var(--ease)',
    }}>
      <div style={{
        width: 'min(740px, 100%)', background: 'var(--surface)', borderRadius: 22,
        border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)',
        display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 56px)',
        animation: 'cadPop .24s var(--ease)',
      }}>
        {/* progress header */}
        <div style={{ padding: '20px 26px 16px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <rect x="3" y="14" width="4" height="7" rx="2" fill="var(--accent)" opacity="0.7" />
                <rect x="10" y="9" width="4" height="12" rx="2" fill="var(--accent)" opacity="0.88" />
                <rect x="17" y="4" width="4" height="17" rx="2" fill="var(--accent)" />
              </svg>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}>Cadence setup</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12.5, color: 'var(--ink-3)', fontWeight: 600 }}>Step {step + 1} of {CAD_OB_STEPS.length}</span>
              <button onClick={onFinish} className="cad-step" style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-3)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                <CadIcon name="x" size={15} />
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {CAD_OB_STEPS.map((s, i) => {
              const done = i < step, active = i === step;
              return (
                <div key={s.key} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: '100%', height: 4, borderRadius: 99, background: done || active ? 'var(--accent)' : 'var(--border)', opacity: active ? 1 : done ? 0.6 : 1, transition: 'background .3s' }} />
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: active ? 'var(--accent-ink)' : 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.05em', whiteSpace: 'nowrap' }}>{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* content */}
        <div className="cad-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '28px 30px 20px' }}>
          {stepContent[CAD_OB_STEPS[step].key]}
        </div>

        {/* footer */}
        <div style={{ padding: '16px 26px 20px', borderTop: '1px solid var(--border)', display: 'flex', gap: 12, flexShrink: 0 }}>
          {step > 0 && <CadBtn variant="ghost" onClick={() => setStep(step - 1)}>← Back</CadBtn>}
          <span style={{ flex: 1 }} />
          {!isLast && step > 0 && (
            <CadBtn variant="quiet" onClick={() => setStep(step + 1)} style={{ color: 'var(--ink-3)' }}>Skip for now</CadBtn>
          )}
          <CadBtn
            variant="primary"
            icon={isLast ? 'bolt' : 'arrowR'}
            disabled={!canNext() || saving}
            onClick={() => isLast ? handleFinish() : setStep(step + 1)}
          >
            {saving ? 'Saving…' : isLast ? 'Launch Cadence' : 'Continue'}
          </CadBtn>
        </div>
      </div>
    </div>
  );
}
