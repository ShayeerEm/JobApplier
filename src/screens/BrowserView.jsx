import { useState, useEffect, useCallback } from 'react';
import { getBrowserScreenshot } from '../api/client.js';
import useStore from '../store/index.js';
import { CadIcon } from '../components/ui.jsx';
import { CadBtn } from '../components/forms.jsx';

function CadBrowserToolbar({ onRefresh, loading, lastUpdate, running }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--surface-2)' }}>
      <div style={{ display: 'flex', gap: 6 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ width: 12, height: 12, borderRadius: 99, background: ['#FF5F57','#FEBC2E','#28C840'][i], opacity: 0.85 }} />
        ))}
      </div>
      <div style={{ flex: 1, padding: '7px 12px', borderRadius: 9, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 12.5, color: 'var(--ink-3)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <CadIcon name="lock" size={12} style={{ color: 'var(--ok)' }} />
        <span>Cadence Browser — automated session</span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {lastUpdate && (
          <span style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>
            Updated {lastUpdate}
          </span>
        )}
        <CadBtn variant="ghost" size="sm" icon="refresh" onClick={onRefresh} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </CadBtn>
      </div>
    </div>
  );
}

function CadBrowserEmpty({ running }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 40 }}>
      <div style={{ width: 64, height: 64, borderRadius: 18, background: 'var(--surface-3)', color: 'var(--ink-3)', display: 'grid', placeItems: 'center' }}>
        <CadIcon name="globe" size={32} />
      </div>
      <div style={{ textAlign: 'center', maxWidth: 340 }}>
        <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--ink)', marginBottom: 8 }}>
          {running ? 'Browser is starting up…' : 'Browser is not running'}
        </div>
        <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.55 }}>
          {running
            ? 'Cadence is launching the browser to start processing jobs. A live preview will appear here shortly.'
            : 'Start the agent from the Dashboard or Automatic screen to see the browser in action.'}
        </div>
      </div>
    </div>
  );
}

export default function CadBrowserView() {
  const { running, browserScreenshot, setBrowserScreenshot } = useStore();
  const [loading, setLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [error, setError] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getBrowserScreenshot();
      const shot = data?.screenshot || '';
      setBrowserScreenshot(shot || null);
      setLastUpdate(new Date().toLocaleTimeString());
      if (!shot) setError(null);
    } catch (e) {
      setError('Could not reach the backend.');
    } finally {
      setLoading(false);
    }
  }, [setBrowserScreenshot]);

  // Auto-refresh every 3s when agent is running
  useEffect(() => {
    if (!autoRefresh || !running) return;
    refresh();
    const id = setInterval(refresh, 3000);
    return () => clearInterval(id);
  }, [autoRefresh, running, refresh]);

  // Initial load
  useEffect(() => {
    refresh();
  }, []);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginBottom: 22, maxWidth: 1120, marginInline: 'auto' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0, letterSpacing: '-.01em' }}>Live browser</h1>
          <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>
            Watch Cadence work in real time — read-only view of the automated browser session.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center' }}>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 12px', borderRadius: 9, border: '1px solid var(--border)', background: autoRefresh ? 'var(--accent-soft)' : 'var(--surface-2)', color: autoRefresh ? 'var(--accent-ink)' : 'var(--ink-2)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-ui)' }}
          >
            <span style={{ width: 8, height: 8, borderRadius: 99, background: autoRefresh ? 'var(--ok)' : 'var(--border-strong)', flexShrink: 0 }} className={autoRefresh && running ? 'cad-pulse' : ''} />
            {autoRefresh ? 'Auto-refresh on' : 'Auto-refresh off'}
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ borderRadius: 18, border: '1px solid var(--border)', background: 'var(--surface)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <CadBrowserToolbar onRefresh={refresh} loading={loading} lastUpdate={lastUpdate} running={running} />

          {error && (
            <div style={{ padding: '12px 16px', background: 'var(--danger-soft)', borderBottom: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)', display: 'flex', gap: 9, alignItems: 'center' }}>
              <CadIcon name="warn" size={15} style={{ color: 'var(--danger)' }} />
              <span style={{ fontSize: 13, color: 'var(--ink)' }}>{error}</span>
            </div>
          )}

          {browserScreenshot ? (
            <div style={{ position: 'relative', lineHeight: 0, background: '#1a1a1a' }}>
              <img
                src={'data:image/png;base64,' + browserScreenshot}
                alt="Browser screenshot"
                style={{ width: '100%', display: 'block', maxHeight: 680, objectFit: 'contain' }}
              />
              {loading && (
                <div style={{ position: 'absolute', bottom: 12, right: 12, padding: '6px 12px', borderRadius: 8, background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: 12, fontWeight: 600, display: 'flex', gap: 7, alignItems: 'center' }}>
                  <CadIcon name="refresh" size={13} />
                  Refreshing…
                </div>
              )}
            </div>
          ) : (
            <CadBrowserEmpty running={running} />
          )}
        </div>

        {/* Info bar */}
        <div style={{ display: 'flex', gap: 14, marginTop: 14, padding: '13px 16px', borderRadius: 13, background: 'var(--accent-softer)', border: '1px solid var(--accent-line)', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          <CadIcon name="shield" size={16} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 1 }} />
          <span>
            This is a read-only view. Cadence uses a dedicated Chromium session with human-paced interactions to avoid spam detection — your personal browser is unaffected.
          </span>
        </div>
      </div>
    </div>
  );
}
