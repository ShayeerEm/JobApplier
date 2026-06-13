import { useState, useEffect } from 'react';
import { getSettings, updateSettings, testApiKey } from '../api/client.js';
import useStore from '../store/index.js';
import { CadIcon } from '../components/ui.jsx';
import {
  CadBtn, CadField, CadInput, CadTextarea, CadToggle, CadToggleRow,
  CadSelect, CadSlider, CadChips, CadChoiceChips, CadSettingCard, CadSegment,
} from '../components/forms.jsx';

const SENIORITY_OPTS = ['Junior', 'Mid', 'Senior', 'Lead', 'Principal', 'Director'];
const WORK_TYPE_OPTS  = ['Full-time', 'Part-time', 'Contract', 'Casual', 'Internship'];
const ARRANGEMENT_OPTS = ['Remote', 'Hybrid', 'On-site'];
const CAPTCHA_OPTS    = ['pause', 'skip', 'notify'];
const FONT_OPTS       = [
  { key: 'inter',    label: 'Inter (default)' },
  { key: 'lato',     label: 'Lato' },
  { key: 'system',   label: 'System UI' },
];
const THEME_OPTS = [
  { key: 'evergreen', label: 'Evergreen' },
  { key: 'indigo',    label: 'Indigo'    },
  { key: 'clay',      label: 'Clay'      },
  { key: 'plum',      label: 'Plum'      },
  { key: 'slate',     label: 'Slate'     },
];

function Divider() {
  return <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0' }} />;
}

function SectionLabel({ children }) {
  return (
    <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--ink-3)', letterSpacing: '.07em', textTransform: 'uppercase', padding: '12px 2px 4px' }}>
      {children}
    </div>
  );
}

export default function CadSettings() {
  const { setSettings: storeSetSettings } = useStore();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  // Appearance (stored locally, not in backend)
  const [darkMode, setDarkMode] = useState(() => document.documentElement.getAttribute('data-mode') === 'dark');
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'evergreen');
  const [font, setFont] = useState(() => document.documentElement.getAttribute('data-font') || 'inter');

  useEffect(() => {
    getSettings().then((data) => {
      setForm(data || {});
    }).catch(() => setForm({}));
  }, []);

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const updated = await updateSettings(form);
      storeSetSettings(updated || form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (_) {
      setSaved(false);
    } finally {
      setSaving(false);
    }
  };

  const handleTestKey = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testApiKey(form?.api_key);
      setTestResult(res?.ok ? 'ok' : 'fail');
    } catch (_) {
      setTestResult('fail');
    } finally {
      setTesting(false);
    }
  };

  const applyDark = (v) => {
    setDarkMode(v);
    document.documentElement.setAttribute('data-mode', v ? 'dark' : 'light');
    localStorage.setItem('cad-dark', v ? '1' : '0');
  };
  const applyTheme = (t) => {
    setTheme(t);
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('cad-theme', t);
  };
  const applyFont = (f) => {
    setFont(f);
    document.documentElement.setAttribute('data-font', f);
    localStorage.setItem('cad-font', f);
  };

  if (!form) {
    return (
      <div style={{ maxWidth: 760, margin: '60px auto', textAlign: 'center', color: 'var(--ink-3)' }}>Loading settings…</div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginBottom: 26, maxWidth: 760, marginInline: 'auto' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0 }}>Settings</h1>
          <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>Configure your profile, preferences, and how Cadence works.</p>
        </div>
        <CadBtn variant={saved ? 'soft' : 'primary'} icon={saved ? 'check' : 'send'} onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : saved ? 'Saved!' : 'Save changes'}
        </CadBtn>
      </div>

      <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>

        {/* Profile */}
        <CadSettingCard title="Your profile" desc="Used in cover letters and applications." icon="user">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <CadField label="Full name">
              <CadInput value={form.user_name || ''} onChange={(v) => set('user_name', v)} placeholder="Alex Smith" />
            </CadField>
            <CadField label="Email">
              <CadInput value={form.email || ''} onChange={(v) => set('email', v)} placeholder="alex@email.com" type="email" />
            </CadField>
            <CadField label="Phone">
              <CadInput value={form.phone || ''} onChange={(v) => set('phone', v)} placeholder="+61 400 000 000" />
            </CadField>
            <CadField label="Location">
              <CadInput value={form.location || ''} onChange={(v) => set('location', v)} placeholder="Sydney, NSW" />
            </CadField>
          </div>
        </CadSettingCard>

        {/* API key */}
        <CadSettingCard title="Anthropic API key" desc="Your key — charged at cost, never stored in the cloud." icon="key">
          <CadField label="API key">
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <CadInput
                  value={form.api_key || ''}
                  onChange={(v) => set('api_key', v)}
                  placeholder="sk-ant-…"
                  type="password"
                />
              </div>
              <CadBtn variant="ghost" size="sm" onClick={handleTestKey} disabled={testing || !form.api_key}>
                {testing ? 'Testing…' : 'Test key'}
              </CadBtn>
            </div>
          </CadField>
          {testResult && (
            <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center', padding: '10px 13px', borderRadius: 10, background: testResult === 'ok' ? 'var(--ok-soft)' : 'var(--danger-soft)', border: `1px solid color-mix(in srgb, ${testResult === 'ok' ? 'var(--ok)' : 'var(--danger)'} 25%, transparent)` }}>
              <CadIcon name={testResult === 'ok' ? 'checkCircle' : 'warn'} size={15} style={{ color: testResult === 'ok' ? 'var(--ok)' : 'var(--danger)' }} />
              <span style={{ fontSize: 13, color: 'var(--ink)' }}>{testResult === 'ok' ? 'API key is valid and connected.' : 'API key test failed — check the key and try again.'}</span>
            </div>
          )}
          <div style={{ marginTop: 14 }}>
            <CadField label="Monthly budget cap (USD)" hint="Cadence will pause when spend approaches this limit.">
              <CadInput value={form.monthly_budget ?? ''} onChange={(v) => set('monthly_budget', Number(v))} prefix="$" placeholder="20" type="number" />
            </CadField>
          </div>
        </CadSettingCard>

        {/* Job search */}
        <CadSettingCard title="Job search" desc="What roles to target and where to look." icon="briefcase">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <CadField label="Target roles" hint="Press Enter to add a role. Cadence searches for these on every board.">
              <CadChips values={form.roles || []} onChange={(v) => set('roles', v)} placeholder="e.g. Frontend Engineer" tone="accent" />
            </CadField>
            <CadField label="Seniority">
              <CadChoiceChips options={SENIORITY_OPTS} value={form.seniority || []} onChange={(v) => set('seniority', v)} />
            </CadField>
            <CadField label="Work type">
              <CadChoiceChips options={WORK_TYPE_OPTS} value={form.work_type || []} onChange={(v) => set('work_type', v)} />
            </CadField>
            <CadField label="Arrangement">
              <CadChoiceChips options={ARRANGEMENT_OPTS} value={form.arrangement || []} onChange={(v) => set('arrangement', v)} />
            </CadField>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <CadField label="Min pay (annual)" hint="Leave blank to ignore">
                <CadInput value={form.pay_min ?? ''} onChange={(v) => set('pay_min', Number(v))} prefix="$" placeholder="80000" type="number" />
              </CadField>
              <CadField label="Max pay (annual)">
                <CadInput value={form.pay_max ?? ''} onChange={(v) => set('pay_max', Number(v))} prefix="$" placeholder="150000" type="number" />
              </CadField>
            </div>
            <CadField label="Target locations" hint="Locations to search within. Leave blank for any.">
              <CadChips values={form.locations || []} onChange={(v) => set('locations', v)} placeholder="e.g. Sydney" />
            </CadField>
            <CadField label="Industries to focus on">
              <CadChips values={form.industries || []} onChange={(v) => set('industries', v)} placeholder="e.g. FinTech" />
            </CadField>
            <CadField label="Exclude industries">
              <CadChips values={form.exclude_industries || []} onChange={(v) => set('exclude_industries', v)} placeholder="e.g. Gambling" tone="danger" />
            </CadField>
            <CadField label="Exclude keywords" hint="Jobs containing these words are auto-skipped.">
              <CadChips values={form.exclude_keywords || []} onChange={(v) => set('exclude_keywords', v)} placeholder="e.g. unpaid" tone="danger" />
            </CadField>
          </div>
        </CadSettingCard>

        {/* Automation behaviour */}
        <CadSettingCard title="Automation behaviour" desc="Control pace, thresholds, and gating." icon="sliders">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <CadField label={`Daily application cap — ${form.daily_cap ?? 12} per day`} hint="Cadence stops once it reaches this number each calendar day.">
              <CadSlider value={form.daily_cap ?? 12} onChange={(v) => set('daily_cap', v)} min={1} max={30} step={1} unit=" / day" labels={['1', '15', '30']} />
            </CadField>
            <Divider />
            <CadField label={`Fit score — auto-apply above ${form.fit_ask_between ?? 75}%`} hint="Jobs scoring above this threshold are applied to automatically. Jobs below are skipped.">
              <CadSlider value={form.fit_ask_between ?? 75} onChange={(v) => set('fit_ask_between', v)} min={50} max={100} step={5} unit="%" labels={['50%', '75%', '100%']} />
            </CadField>
            <CadField label={`Fit score — flag below ${form.fit_ask_between ?? 75}%, skip below ${form.fit_skip_below ?? 55}%`} hint="Jobs in the ask range get surfaced for your decision. Jobs below skip threshold are auto-skipped.">
              <CadSlider value={form.fit_skip_below ?? 55} onChange={(v) => set('fit_skip_below', v)} min={0} max={Number(form.fit_ask_between ?? 75)} step={5} unit="%" labels={['0%', '55%']} />
            </CadField>
            <Divider />
            <CadField label={`Human pacing — ${form.human_pacing ?? 78} WPM`} hint="Typing speed to mimic a human. Higher = faster but more detectable.">
              <CadSlider value={form.human_pacing ?? 78} onChange={(v) => set('human_pacing', v)} min={30} max={140} step={5} unit=" WPM" labels={['30', '78', '140']} />
            </CadField>
          </div>
        </CadSettingCard>

        {/* Browser */}
        <CadSettingCard title="Browser" desc="How Cadence controls the automated browser." icon="globe">
          <CadToggleRow
            label="Show browser window"
            desc="Display the automation window while Cadence works. Turn off to run silently in the background."
            icon="globe"
            value={form.browser_visible ?? true}
            onChange={(v) => set('browser_visible', v)}
          />
          <Divider />
          <CadField label="CAPTCHA behaviour" hint="What Cadence should do when it encounters a CAPTCHA.">
            <CadChoiceChips options={CAPTCHA_OPTS} value={[form.captcha_behavior || 'pause']} onChange={([v]) => set('captcha_behavior', v)} multi={false} />
          </CadField>
        </CadSettingCard>

        {/* Appearance */}
        <CadSettingCard title="Appearance" desc="Theme, colour, and font — stored locally in your browser." icon="sun">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <CadToggleRow label="Dark mode" icon="moon" value={darkMode} onChange={applyDark} />
            <Divider />
            <CadField label="Accent colour">
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {THEME_OPTS.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => applyTheme(t.key)}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                      padding: '10px 14px', borderRadius: 12, border: '2px solid ' + (theme === t.key ? 'var(--accent)' : 'var(--border)'),
                      background: theme === t.key ? 'var(--accent-soft)' : 'var(--surface-2)',
                      cursor: 'pointer', transition: 'all .15s',
                    }}
                  >
                    <div style={{ width: 22, height: 22, borderRadius: 99, background: { evergreen: '#1F7A4B', indigo: '#4557CB', clay: '#C0533B', plum: '#8B44B6', slate: '#4B5563' }[t.key] }} />
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: theme === t.key ? 'var(--accent-ink)' : 'var(--ink-2)' }}>{t.label}</span>
                  </button>
                ))}
              </div>
            </CadField>
            <Divider />
            <CadField label="Font pairing">
              <CadSegment value={font} onChange={applyFont} options={FONT_OPTS} />
            </CadField>
          </div>
        </CadSettingCard>

        {/* Privacy */}
        <CadSettingCard title="Privacy & data" desc="Everything stays on your machine." icon="shield">
          <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.65 }}>
            <p style={{ margin: '0 0 10px' }}>Cadence stores all data locally in <code style={{ fontSize: 12.5, background: 'var(--surface-3)', padding: '2px 6px', borderRadius: 5 }}>~/.cadence/</code> — no account, no cloud sync, no telemetry.</p>
            <p style={{ margin: 0 }}>The only outbound calls are to the Anthropic API using your key, and to job boards using your existing browser session.</p>
          </div>
          <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
            <CadBtn variant="ghost" size="sm" icon="ext">Open data folder</CadBtn>
            <CadBtn variant="danger" size="sm" icon="x">Clear all data</CadBtn>
          </div>
        </CadSettingCard>

        <div style={{ height: 24 }} />
      </div>
    </div>
  );
}
