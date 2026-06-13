import React, { useState } from 'react';
import { CadIcon, CadAvatar, CadBoardTag, CadFitPill, CadStatusBadge } from './ui.jsx';
import { CadBtn } from './forms.jsx';
import { decideFlagged } from '../api/client.js';
import useStore from '../store/index.js';

// Modal keyframes are in index.css as cadFade / cadPop

// ── CadModalShell ─────────────────────────────────────────────────────────

function CadModalShell({ onClose, children, width = 480 }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center',
        padding: 28, background: 'color-mix(in srgb, var(--ink) 42%, transparent)',
        backdropFilter: 'blur(3px)', animation: 'cadFade .18s var(--ease)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cad-scroll"
        style={{
          width: `min(${width}px, 100%)`, maxHeight: '86%', overflowY: 'auto',
          background: 'var(--surface)', borderRadius: 20, border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)', animation: 'cadPop .22s var(--ease)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

// ── CadFitModal ───────────────────────────────────────────────────────────

export function CadFitModal({ job, onClose }) {
  const [choice, setChoice] = useState(null);
  const [loading, setLoading] = useState(false);
  const { setJobs, jobs } = useStore();
  const flags = job.flags || ['Outside your stated preferences'];

  const handleConfirm = async () => {
    if (!choice) return;
    setLoading(true);
    try {
      await decideFlagged(job.id, choice);
      // Update local job status
      setJobs(jobs.map((j) =>
        j.id === job.id
          ? { ...j, status: choice === 'apply' ? 'queued' : 'skipped' }
          : j
      ));
    } catch (e) {
      // Still close modal even on error
    } finally {
      setLoading(false);
      if (choice === 'adjust') {
        useStore.getState().setScreen('settings');
      }
      onClose();
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center', padding: 28,
        background: 'color-mix(in srgb, var(--ink) 42%, transparent)', backdropFilter: 'blur(3px)',
        animation: 'cadFade .18s var(--ease)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cad-scroll"
        style={{
          width: 'min(560px, 100%)', maxHeight: '86%', overflowY: 'auto',
          background: 'var(--surface)', borderRadius: 20, border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)', animation: 'cadPop .22s var(--ease)',
        }}
      >
        {/* header */}
        <div style={{ padding: '22px 24px 18px', borderBottom: '1px solid var(--border)', position: 'relative' }}>
          <button
            onClick={onClose}
            className="cad-step"
            style={{
              position: 'absolute', top: 18, right: 18, width: 30, height: 30, borderRadius: 8,
              border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-2)',
              cursor: 'pointer', display: 'grid', placeItems: 'center',
            }}
          >
            <CadIcon name="x" size={16} />
          </button>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8, padding: '5px 11px',
            borderRadius: 99, background: 'var(--warn-soft)', color: 'var(--warn)',
            fontSize: 12, fontWeight: 700, marginBottom: 14,
          }}>
            <CadIcon name="warn" size={15} /> Paused for your decision
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
            <CadAvatar name={job.company} size={46} />
            <div style={{ flex: 1 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, color: 'var(--ink)', margin: 0 }}>{job.title}</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{job.company}</span>
                <span style={{ color: 'var(--border-strong)' }}>·</span>
                <CadBoardTag board={job.board} />
                <span style={{ color: 'var(--border-strong)' }}>·</span>
                <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{job.location}</span>
              </div>
            </div>
            <CadFitPill value={job.fit} size="lg" />
          </div>
        </div>

        {/* body */}
        <div style={{ padding: '20px 24px 8px' }}>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <CadIcon name="spark" size={17} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 4 }}>Why Cadence flagged this</div>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                {job.why || 'This role doesn\'t look like a strong fit.'} I can still apply if you'd like — but it's a weaker match than the roles in your queue.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
            {flags.map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 12px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <CadIcon name="dot" size={9} style={{ color: 'var(--warn)' }} />
                <span style={{ fontSize: 13, color: 'var(--ink)' }}>{f}</span>
              </div>
            ))}
          </div>
        </div>

        {/* choices */}
        <div style={{ padding: '4px 24px 22px' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10 }}>Your call</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {[
              { key: 'skip', icon: 'x', title: 'Skip this job', desc: 'Move on and don\'t apply.' },
              { key: 'adjust', icon: 'sliders', title: 'Adjust my preferences', desc: 'Open preferences so future matches are tighter.' },
              { key: 'apply', icon: 'send', title: 'Apply anyway', desc: 'Tailor my résumé and submit regardless — your call.' },
            ].map((opt) => {
              const sel = choice === opt.key;
              return (
                <button
                  key={opt.key}
                  onClick={() => setChoice(opt.key)}
                  className="cad-card-hover"
                  style={{
                    display: 'flex', alignItems: 'center', gap: 13, padding: '13px 15px',
                    borderRadius: 13, cursor: 'pointer', textAlign: 'left',
                    border: '1px solid ' + (sel ? 'var(--accent)' : 'var(--border)'),
                    background: sel ? 'var(--accent-soft)' : 'var(--surface)', width: '100%',
                  }}
                >
                  <div style={{
                    width: 34, height: 34, borderRadius: 9, flexShrink: 0, display: 'grid', placeItems: 'center',
                    background: sel ? 'var(--accent)' : 'var(--surface-3)',
                    color: sel ? 'var(--ink-on-accent)' : 'var(--ink-2)',
                  }}>
                    <CadIcon name={opt.icon} size={17} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>{opt.title}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{opt.desc}</div>
                  </div>
                  <div style={{ width: 20, height: 20, borderRadius: 99, border: '2px solid ' + (sel ? 'var(--accent)' : 'var(--border-strong)'), display: 'grid', placeItems: 'center' }}>
                    {sel && <span style={{ width: 10, height: 10, borderRadius: 99, background: 'var(--accent)' }} />}
                  </div>
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            <CadBtn variant="ghost" onClick={onClose} style={{ flex: 1 }}>Decide later</CadBtn>
            <CadBtn
              variant="primary"
              disabled={!choice || loading}
              onClick={handleConfirm}
              style={{ flex: 1 }}
              icon={choice === 'apply' ? 'send' : choice === 'adjust' ? 'sliders' : 'check'}
            >
              {loading ? 'Saving…' : choice === 'apply' ? 'Apply anyway' : choice === 'adjust' ? 'Open preferences' : choice === 'skip' ? 'Skip job' : 'Confirm'}
            </CadBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CadApiUsageModal ──────────────────────────────────────────────────────

export function CadApiUsageModal({ onClose, onPreviewError }) {
  const { apiStatus } = useStore();
  return (
    <CadModalShell onClose={onClose} width={460}>
      <div style={{ padding: '22px 24px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
        <div style={{ width: 40, height: 40, borderRadius: 11, background: 'var(--ok-soft)', color: 'var(--ok)', display: 'grid', placeItems: 'center' }}>
          <CadIcon name="key" size={20} />
        </div>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 600, color: 'var(--ink)' }}>API &amp; usage</h2>
          <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{apiStatus?.model || 'Claude Sonnet 4.6'} · your key</div>
        </div>
        <button onClick={onClose} className="cad-step" style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-2)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <CadIcon name="x" size={16} />
        </button>
      </div>
      <div style={{ padding: '18px 24px' }}>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          {[
            { l: 'Today', v: `$${(apiStatus?.todaySpend || 0).toFixed(2)}` },
            { l: 'This month', v: `$${(apiStatus?.monthSpend || 0).toFixed(2)}` },
            { l: 'Per application', v: '~$0.03' },
          ].map((x) => (
            <div key={x.l} style={{ flex: 1, padding: '13px 14px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600 }}>{x.l}</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 21, fontWeight: 600, color: 'var(--ink)', marginTop: 4 }}>{x.v}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 11, background: 'var(--accent-softer)', border: '1px solid var(--accent-line)', display: 'flex', gap: 10 }}>
          <CadIcon name="shield" size={16} style={{ color: 'var(--accent)', marginTop: 1 }} />
          <span style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>If a call ever fails or your balance runs out, Cadence pauses immediately and shows you the exact error.</span>
        </div>
      </div>
      <div style={{ padding: '4px 24px 22px', display: 'flex', gap: 10 }}>
        <CadBtn variant="primary" size="md" icon="refresh" style={{ flex: 1 }} onClick={onClose}>Test connection</CadBtn>
        <button onClick={onPreviewError} className="cad-link" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: 'var(--ink-3)' }}>
          Preview error prompt →
        </button>
      </div>
    </CadModalShell>
  );
}

// ── CadApiErrorModal ──────────────────────────────────────────────────────

export function CadApiErrorModal({ onClose }) {
  return (
    <CadModalShell onClose={onClose} width={480}>
      <div style={{ padding: '24px 24px 4px', textAlign: 'center' }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--danger-soft)', color: 'var(--danger)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
          <CadIcon name="warn" size={26} />
        </div>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>Cadence paused — API stopped responding</h2>
        <p style={{ margin: '8px auto 0', maxWidth: 380, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
          Your last applications are safe. Cadence stopped the moment your provider returned an error.
        </p>
      </div>
      <div style={{ padding: '18px 24px' }}>
        <div style={{ padding: '13px 15px', borderRadius: 11, background: '#1d1410', border: '1px solid color-mix(in srgb, var(--danger) 40%, transparent)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 7 }}>
            <CadIcon name="x" size={13} stroke={2.4} style={{ color: '#E07A63' }} />
            <span style={{ fontSize: 11, fontWeight: 700, color: '#E07A63', letterSpacing: '.05em' }}>HTTP 400 · invalid_request_error</span>
          </div>
          <code style={{ fontSize: 12.5, color: '#E8C9BF', fontFamily: 'ui-monospace, Menlo, monospace', lineHeight: 1.5, display: 'block' }}>
            "Your credit balance is too low to access the Anthropic API. Please go to Plans &amp; Billing to upgrade or purchase credits."
          </code>
        </div>
      </div>
      <div style={{ padding: '4px 24px 22px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <CadBtn variant="primary" icon="ext" onClick={onClose} style={{ width: '100%' }}>Add credits at your provider</CadBtn>
          <div style={{ display: 'flex', gap: 9 }}>
            <CadBtn variant="ghost" icon="key" onClick={onClose} style={{ flex: 1 }}>Update API key</CadBtn>
            <CadBtn variant="ghost" icon="refresh" onClick={onClose} style={{ flex: 1 }}>Retry now</CadBtn>
          </div>
          <button onClick={onClose} className="cad-link" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--ink-3)', padding: '6px 0' }}>Stay paused for now</button>
        </div>
      </div>
    </CadModalShell>
  );
}

// ── CadAppDetail ──────────────────────────────────────────────────────────

export function CadAppDetail({ job, onClose }) {
  const [tab, setTab] = useState('resume');
  if (!job) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center', padding: 28,
        background: 'color-mix(in srgb, var(--ink) 42%, transparent)', backdropFilter: 'blur(3px)',
        animation: 'cadFade .18s var(--ease)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cad-scroll"
        style={{
          width: 'min(900px, 100%)', maxHeight: '90%', overflowY: 'auto',
          background: 'var(--surface)', borderRadius: 20, border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)', animation: 'cadPop .22s var(--ease)',
        }}
      >
        {/* header */}
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 14 }}>
          <CadAvatar name={job.company} size={50} />
          <div style={{ flex: 1 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, color: 'var(--ink)', margin: 0 }}>{job.title}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13.5, color: 'var(--ink-2)', fontWeight: 500 }}>{job.company}</span>
              <CadBoardTag board={job.board} />
              <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{job.location}</span>
              {job.appliedAt && <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>Applied {job.appliedAt}</span>}
            </div>
          </div>
          <CadFitPill value={job.fit} size="lg" />
          <CadStatusBadge status={job.status} />
          <button onClick={onClose} className="cad-step" style={{ width: 32, height: 32, borderRadius: 9, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--ink-2)', cursor: 'pointer', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <CadIcon name="x" size={17} />
          </button>
        </div>

        {/* tabs */}
        <div style={{ padding: '14px 24px 0', display: 'flex', gap: 4, borderBottom: '1px solid var(--border)' }}>
          {[
            { key: 'resume', label: 'Tailored résumé', icon: 'doc' },
            { key: 'cover', label: 'Cover letter', icon: 'pen' },
            { key: 'answers', label: 'Screening answers', icon: 'checkCircle' },
          ].map((tb) => {
            const active = tab === tb.key;
            return (
              <button
                key={tb.key}
                onClick={() => setTab(tb.key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 7, padding: '9px 15px',
                  border: 'none', background: 'transparent', cursor: 'pointer',
                  fontFamily: 'var(--font-ui)', fontSize: 13.5, fontWeight: 600,
                  color: active ? 'var(--accent-ink)' : 'var(--ink-2)',
                  borderBottom: '2px solid ' + (active ? 'var(--accent)' : 'transparent'),
                  marginBottom: -1, transition: 'all .15s',
                }}
              >
                <CadIcon name={tb.icon} size={16} />{tb.label}
              </button>
            );
          })}
        </div>

        <div style={{ padding: '22px 24px 26px' }}>
          {tab === 'resume' && (
            <div>
              {job.tailoredChanges ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 12, background: 'var(--accent-softer)', border: '1px solid var(--accent-line)', marginBottom: 16 }}>
                    <CadIcon name="spark" size={16} style={{ color: 'var(--accent)' }} />
                    <span style={{ fontSize: 13, color: 'var(--ink-2)' }}><b style={{ color: 'var(--ink)' }}>{job.tailoredChanges.length} sections reframed</b> from your master résumé.</span>
                  </div>
                  {job.tailoredChanges.map((ch, i) => (
                    <div key={i} style={{ marginBottom: 12, padding: '14px 16px', borderRadius: 13, border: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>{ch.section}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                        <div>
                          <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--ink-3)', letterSpacing: '.06em', marginBottom: 5 }}>BASE</div>
                          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.55 }}>{ch.base}</p>
                        </div>
                        <div style={{ background: 'var(--accent-softer)', borderRadius: 10, padding: '10px 13px' }}>
                          <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--accent-ink)', letterSpacing: '.06em', marginBottom: 5 }}>TAILORED</div>
                          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink)', lineHeight: 1.55 }}>{ch.tailored}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: '40px 30px', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5, border: '1px dashed var(--border-strong)', borderRadius: 14 }}>
                  No tailored résumé available for this application yet.
                </div>
              )}
            </div>
          )}
          {tab === 'cover' && (
            <div>
              {job.coverLetter ? (
                <div style={{ padding: '22px 24px', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface-2)', lineHeight: 1.75 }}>
                  {job.coverLetter.split('\n\n').map((para, i) => (
                    <p key={i} style={{ margin: '0 0 14px', fontSize: 13.5, color: i === 0 ? 'var(--ink)' : 'var(--ink-2)', fontFamily: i === 0 ? 'var(--font-display)' : 'inherit' }}>{para}</p>
                  ))}
                </div>
              ) : (
                <div style={{ padding: '40px 30px', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5, border: '1px dashed var(--border-strong)', borderRadius: 14 }}>
                  No cover letter available for this application.
                </div>
              )}
            </div>
          )}
          {tab === 'answers' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {(job.screeningAnswers || []).length === 0 ? (
                <div style={{ padding: '40px 30px', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5, border: '1px dashed var(--border-strong)', borderRadius: 14 }}>
                  No screening answers available.
                </div>
              ) : (
                (job.screeningAnswers || []).map((qa, i) => (
                  <div key={i} style={{ padding: '15px 17px', borderRadius: 13, border: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>{qa.question}</div>
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>{qa.answer}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div style={{ padding: '0 24px 22px', display: 'flex', gap: 10 }}>
          <CadBtn variant="ghost" icon="ext" size="sm" onClick={onClose}>View on {job.board}</CadBtn>
          <CadBtn variant="ghost" icon="doc" size="sm" onClick={onClose}>Download documents</CadBtn>
          <span style={{ flex: 1 }} />
          <CadBtn variant="quiet" size="sm" onClick={onClose} style={{ color: 'var(--ink-3)' }}>Close</CadBtn>
        </div>
      </div>
    </div>
  );
}
