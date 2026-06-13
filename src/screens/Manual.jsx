import { useState } from 'react';
import { addManualJob } from '../api/client.js';
import useStore from '../store/index.js';
import { CadIcon, CadAvatar, CadBoardTag } from '../components/ui.jsx';
import { CadBtn } from '../components/forms.jsx';

const QUICK_TIPS = [
  { icon: 'seek', label: 'Seek', example: 'seek.com.au/job/view/…', color: '#E63946' },
  { icon: 'linkedin', label: 'LinkedIn', example: 'linkedin.com/jobs/view/…', color: '#2C68C4' },
  { icon: 'indeed', label: 'Indeed', example: 'indeed.com/viewjob?jk=…', color: '#2557A7' },
];

export default function CadManual() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const addActivity = useStore((s) => s.addActivity);
  const setJobs = useStore((s) => s.setJobs);
  const jobs = useStore((s) => s.jobs);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const job = await addManualJob(trimmed);
      setResult(job);
      setJobs([job, ...jobs]);
      addActivity({ kind: 'read', message: `Manual job queued: ${job.title || 'Job'} at ${job.company || 'Unknown'}`, timestamp: new Date().toISOString() });
      setUrl('');
    } catch (e) {
      setError(e.message || 'Failed to add job. Check the URL and try again.');
    } finally {
      setLoading(false);
    }
  };

  const boardFromUrl = (u) => {
    if (u.includes('seek.com')) return 'Seek';
    if (u.includes('linkedin.com')) return 'LinkedIn';
    if (u.includes('indeed.com')) return 'Indeed';
    return null;
  };

  const detectedBoard = boardFromUrl(url);

  return (
    <div style={{ maxWidth: 700, margin: '0 auto' }}>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0, letterSpacing: '-.01em' }}>Manual apply</h1>
        <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>
          Paste a job URL and Cadence will read the listing, tailor your résumé, write a cover letter, and apply for you.
        </p>
      </div>

      {/* URL input form */}
      <div style={{ padding: '24px', borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)', marginBottom: 20 }}>
        <form onSubmit={handleSubmit}>
          <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)', display: 'block', marginBottom: 10 }}>
            Job URL
          </label>
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 11, border: '1.5px solid ' + (detectedBoard ? 'var(--accent)' : 'var(--border-strong)'), background: 'var(--surface-2)' }}>
              {detectedBoard ? (
                <CadBoardTag board={detectedBoard} />
              ) : (
                <CadIcon name="link" size={16} style={{ color: 'var(--ink-3)', flexShrink: 0 }} />
              )}
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.seek.com.au/job/view/…"
                style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 14, color: 'var(--ink)', fontFamily: 'var(--font-ui)', outline: 'none' }}
              />
            </div>
            <CadBtn type="submit" variant="primary" icon="send" disabled={!url.trim() || loading} style={{ flexShrink: 0 }}>
              {loading ? 'Adding…' : 'Apply'}
            </CadBtn>
          </div>
        </form>

        {error && (
          <div style={{ marginTop: 12, padding: '11px 14px', borderRadius: 10, background: 'var(--danger-soft)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)', display: 'flex', gap: 9 }}>
            <CadIcon name="warn" size={16} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 1 }} />
            <span style={{ fontSize: 13, color: 'var(--ink)' }}>{error}</span>
          </div>
        )}

        {result && (
          <div style={{ marginTop: 12, padding: '14px 16px', borderRadius: 12, background: 'var(--ok-soft)', border: '1px solid color-mix(in srgb, var(--ok) 30%, transparent)', display: 'flex', alignItems: 'center', gap: 13 }}>
            <CadAvatar name={result.company || 'Job'} size={40} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>{result.title || 'Job queued'}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>
                {result.company ? `${result.company} · ` : ''} Added to queue — Cadence will process it shortly.
              </div>
            </div>
            <CadIcon name="check" size={20} stroke={2.5} style={{ color: 'var(--ok)' }} />
          </div>
        )}
      </div>

      {/* Supported boards */}
      <div style={{ padding: '20px 22px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--border)' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)', marginBottom: 14 }}>Supported job boards</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {QUICK_TIPS.map((t) => (
            <div key={t.label} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 11, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: t.color, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>{t.label}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'ui-monospace, monospace', marginTop: 2 }}>{t.example}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 14, padding: '11px 14px', borderRadius: 10, background: 'var(--accent-softer)', border: '1px solid var(--accent-line)', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          <CadIcon name="shield" size={14} style={{ color: 'var(--accent)', display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
          Make sure you're logged into the job board in your browser before applying — Cadence uses your existing session.
        </div>
      </div>
    </div>
  );
}
