import { useEffect } from 'react';
import useStore from '../store/index.js';
import { getJobs, getActivity, getAgentStatus, startAgent, pauseAgent, resumeAgent } from '../api/client.js';
import { CadIcon, CadAvatar, CadFitPill, CadStatusBadge, CadBoardTag } from '../components/ui.jsx';
import { CadBtn, CadSegment } from '../components/forms.jsx';

const CAD_PIPELINE = [
  { key: 'read', label: 'Read ad', icon: 'doc' },
  { key: 'fit', label: 'Assess fit', icon: 'shield' },
  { key: 'tailor', label: 'Tailor résumé', icon: 'spark' },
  { key: 'cover', label: 'Write cover letter', icon: 'pen' },
  { key: 'submit', label: 'Submit', icon: 'send' },
];

const STATUS_PIPELINE_INDEX = {
  reading: 0,
  evaluating: 1,
  tailoring: 2,
  writing: 3,
  submitting: 4,
};

function CadPipeline({ activeIndex }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
      {CAD_PIPELINE.map((s, i) => {
        const done = i < activeIndex, active = i === activeIndex;
        const c = done ? 'var(--ok)' : active ? 'var(--accent)' : 'var(--ink-3)';
        return (
          <div key={s.key} style={{ display: 'flex', alignItems: 'center', flex: i < CAD_PIPELINE.length - 1 ? '1' : 'none' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, flexShrink: 0 }}>
              <div style={{
                width: 38, height: 38, borderRadius: 11, display: 'grid', placeItems: 'center',
                background: done ? 'var(--ok-soft)' : active ? 'var(--accent-soft)' : 'var(--surface-3)',
                color: c, border: active ? '1px solid var(--accent-line)' : '1px solid transparent',
                position: 'relative',
              }}>
                {active && <span className="cad-ring" style={{ position: 'absolute', inset: -3, borderRadius: 14, border: '2px solid var(--accent)', opacity: 0.4 }} />}
                {done ? <CadIcon name="check" size={18} stroke={2.4} /> : <CadIcon name={s.icon} size={18} />}
              </div>
              <span style={{ fontSize: 11.5, fontWeight: active ? 700 : 500, color: active ? 'var(--ink)' : 'var(--ink-3)', whiteSpace: 'nowrap' }}>{s.label}</span>
            </div>
            {i < CAD_PIPELINE.length - 1 && (
              <div style={{ flex: 1, height: 2, margin: '0 6px', marginBottom: 22, borderRadius: 2, background: i < activeIndex ? 'var(--ok)' : 'var(--border-strong)', minWidth: 18 }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

const ACT_META = {
  read:   { icon: 'doc',         c: 'var(--info)' },
  fit:    { icon: 'shield',      c: 'var(--accent)' },
  tailor: { icon: 'spark',       c: 'var(--accent)' },
  write:  { icon: 'pen',         c: 'var(--accent)' },
  answer: { icon: 'pen',         c: 'var(--accent)' },
  submit: { icon: 'checkCircle', c: 'var(--ok)' },
  flag:   { icon: 'warn',        c: 'var(--warn)' },
  system: { icon: 'gauge',       c: 'var(--info)' },
};

function CadActivityItem({ item, first }) {
  const m = ACT_META[item.kind] || ACT_META.read;
  const timeLabel = item.timestamp
    ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'now';
  return (
    <div style={{ display: 'flex', gap: 13, position: 'relative' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
        <div style={{
          width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', flexShrink: 0,
          background: first ? 'var(--accent-soft)' : 'var(--surface-3)', color: m.c,
          border: first ? '1px solid var(--accent-line)' : '1px solid var(--border)',
        }}>
          <CadIcon name={m.icon} size={16} />
        </div>
        <div style={{ flex: 1, width: 2, background: 'var(--border)', margin: '4px 0', minHeight: 8 }} />
      </div>
      <div style={{ paddingBottom: 18, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{item.company || item.job_title || 'System'}</span>
          <span style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{timeLabel}</span>
          {first && <span className="cad-pulse" style={{ width: 6, height: 6, borderRadius: 99, background: 'var(--accent)' }} />}
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{item.message}</div>
      </div>
    </div>
  );
}

function StatTile({ icon, label, value, sub, tone }) {
  return (
    <div style={{ flex: 1, padding: '16px 18px', borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <CadIcon name={icon} size={16} style={{ color: tone === 'accent' ? 'var(--accent)' : 'var(--ink-3)' }} />
        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-2)' }}>{label}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 600, color: 'var(--ink)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        {sub && <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{sub}</span>}
      </div>
    </div>
  );
}

function QueueRow({ job, onOpen }) {
  const needs = job.status === 'needs-decision';
  return (
    <div onClick={() => needs && onOpen(job)} className="cad-card-hover"
      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 13px', borderRadius: 12, border: '1px solid ' + (needs ? 'var(--warn-soft)' : 'var(--border)'), background: needs ? 'var(--warn-soft)' : 'var(--surface)', cursor: needs ? 'pointer' : 'default' }}>
      <CadAvatar name={job.company} size={36} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{job.title}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3 }}>
          <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>{job.company}</span>
          <span style={{ color: 'var(--border-strong)' }}>·</span>
          <CadBoardTag board={job.board} />
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
        <CadFitPill value={job.fit_score} />
        {needs
          ? <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--warn)' }}>Review →</span>
          : <span style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{(job.location || '').split('·')[0]}</span>}
      </div>
    </div>
  );
}

const cadStepStyle = {
  width: 24, height: 17, borderRadius: 5, border: '1px solid var(--border)', background: 'var(--surface-2)',
  color: 'var(--ink-2)', cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0,
};

export default function CadDashboard() {
  const { jobs, activity, running, pace, runMode, openJob, setScreen } = useStore();
  const setRunning = useStore((s) => s.setRunning);
  const setPace = useStore((s) => s.setPace);
  const setRunMode = useStore((s) => s.setRunMode);
  const setJobs = useStore((s) => s.setJobs);
  const setActivity = useStore((s) => s.setActivity);

  const userName = useStore((s) => s.settings?.user_name || 'there');

  useEffect(() => {
    Promise.all([getJobs(), getActivity(), getAgentStatus()]).then(([j, a, status]) => {
      setJobs(j);
      setActivity(a);
      if (status) {
        setRunning(status.running && !status.paused);
        if (status.pace) setPace(status.pace);
        if (status.mode) setRunMode(status.mode);
      }
    }).catch(() => {});
  }, []);

  const toggleRunning = async () => {
    try {
      if (running) {
        await pauseAgent();
        setRunning(false);
      } else {
        await startAgent();
        setRunning(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const currentJob = jobs.find((j) => ['tailoring', 'writing', 'submitting', 'evaluating'].includes(j.status));
  const queue = jobs.filter((j) => j.status === 'queued' || j.status === 'needs-decision');
  const flagged = jobs.find((j) => j.status === 'needs-decision');
  const appliedToday = jobs.filter((j) => j.status === 'applied').length;
  const continuous = runMode === 'continuous';
  const pipelineIndex = currentJob ? (STATUS_PIPELINE_INDEX[currentJob.status] ?? 1) : 0;

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 1120, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 600, color: 'var(--ink)', margin: 0, letterSpacing: '-.01em' }}>
            {greeting()}, {userName.split(' ')[0] || 'there'}
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'var(--ink-2)' }}>
            {!running ? 'Cadence is paused. Press start when you\'re ready to resume.'
              : continuous ? 'Running continuously — Cadence will keep applying until you pause.'
              : 'Cadence is applying on your behalf — working through your queue at a human pace.'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <CadSegment value={runMode} onChange={setRunMode}
            options={[{ key: 'paced', label: 'Paced', icon: 'clock' }, { key: 'continuous', label: 'Continuous', icon: 'refresh' }]} />
          {!continuous ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 8px 7px 14px', borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600, lineHeight: 1 }}>PACE</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink)', fontWeight: 600, marginTop: 3 }}>{pace}/day</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <button className="cad-step" onClick={() => setPace(Math.min(20, pace + 1))} style={cadStepStyle}><CadIcon name="chevR" size={13} style={{ transform: 'rotate(-90deg)' }} /></button>
                <button className="cad-step" onClick={() => setPace(Math.max(1, pace - 1))} style={cadStepStyle}><CadIcon name="chevR" size={13} style={{ transform: 'rotate(90deg)' }} /></button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px', borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 18, color: 'var(--accent)', fontWeight: 700, lineHeight: 1 }}>∞</span>
              <div style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: 600, lineHeight: 1.2 }}>Until stopped<br /><span style={{ color: 'var(--ink-3)', fontWeight: 500 }}>or API limit</span></div>
            </div>
          )}
          <CadBtn icon={running ? 'pause' : 'play'} variant={running ? 'ghost' : 'primary'} onClick={toggleRunning} style={{ minWidth: 120 }}>
            {running ? 'Pause' : continuous ? 'Run continuously' : 'Start applying'}
          </CadBtn>
        </div>
      </div>

      {/* Flagged alert */}
      {flagged && (
        <div onClick={() => openJob(flagged)} className="cad-card-hover"
          style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', borderRadius: 14, background: 'var(--warn-soft)', border: '1px solid color-mix(in srgb, var(--warn) 30%, transparent)', cursor: 'pointer' }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: 'color-mix(in srgb, var(--warn) 22%, transparent)', color: 'var(--warn)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <CadIcon name="warn" size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>Cadence paused on 1 job that needs your call</div>
            <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>{flagged.title} at {flagged.company} — it doesn't look like a strong fit. Review the reasoning.</div>
          </div>
          <CadBtn size="sm" variant="soft" style={{ background: 'color-mix(in srgb, var(--warn) 18%, transparent)', color: 'var(--warn)' }}>Review</CadBtn>
        </div>
      )}

      {/* Now working hero */}
      {currentJob && (
        <div style={{ padding: 22, borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-md)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 100% at 0% 0%, var(--accent-softer), transparent 55%)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 13, marginBottom: 20 }}>
              <CadAvatar name={currentJob.company} size={44} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-ink)', letterSpacing: '.08em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Now working</span>
                  <CadStatusBadge status={currentJob.status} step={currentJob.step} />
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 600, color: 'var(--ink)', marginTop: 4 }}>
                  {currentJob.title} <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>· {currentJob.company}</span>
                </div>
              </div>
              <CadFitPill value={currentJob.fit_score} size="lg" />
            </div>
            <CadPipeline activeIndex={pipelineIndex} />
            {activity[0] && (
              <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
                <CadIcon name="spark" size={16} style={{ color: 'var(--accent)' }} />
                <span style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{activity[0].message}</span>
                <span className="cad-typing" style={{ display: 'inline-flex', gap: 3 }}><i /><i /><i /></span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Stats */}
      <div style={{ display: 'flex', gap: 14 }}>
        <StatTile icon="checkCircle" label="Applied today" value={appliedToday} sub={`of ${pace} pace`} tone="accent" />
        <StatTile icon="bolt" label="In queue" value={queue.length} sub="ready to go" />
        <StatTile icon="warn" label="Needs you" value={flagged ? 1 : 0} sub="flagged" />
        <StatTile icon="shield" label="Avg fit" value={jobs.length ? Math.round(jobs.reduce((s, j) => s + j.fit_score, 0) / jobs.length) + '%' : '—'} sub="overall" />
      </div>

      {/* Activity + Queue */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 18, alignItems: 'start' }}>
        <div style={{ padding: 22, borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)', margin: 0 }}>Agent activity</h2>
            <span style={{ fontSize: 12, color: 'var(--ink-3)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CadIcon name="refresh" size={14} /> Live
            </span>
          </div>
          {activity.length === 0 ? (
            <div style={{ padding: '30px 0', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13 }}>
              No activity yet. Start Cadence to begin applying.
            </div>
          ) : (
            <div>{activity.slice(0, 8).map((a, i) => <CadActivityItem key={a.id} item={a} first={i === 0} />)}</div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)', margin: 0 }}>Up next</h2>
            <button onClick={() => setScreen('automatic')} className="cad-link"
              style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent-ink)', background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              View all <CadIcon name="chevR" size={14} />
            </button>
          </div>
          {queue.length === 0 ? (
            <div style={{ padding: '20px', borderRadius: 12, border: '1px dashed var(--border-strong)', textAlign: 'center', fontSize: 13, color: 'var(--ink-3)' }}>
              Queue is empty. Start Cadence to find jobs.
            </div>
          ) : (
            queue.slice(0, 4).map((j) => <QueueRow key={j.id} job={j} onOpen={openJob} />)
          )}
          <div style={{ padding: '13px', borderRadius: 12, border: '1px dashed var(--border-strong)', textAlign: 'center', fontSize: 12.5, color: 'var(--ink-3)' }}>
            Cadence checks Seek, LinkedIn &amp; Indeed every 30 min for new matches.
          </div>
        </div>
      </div>
    </div>
  );
}
