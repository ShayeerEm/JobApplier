import React, { useState, useEffect } from 'react';
import { CadIcon, CadAvatar, CadBoardTag, CadFitPill, CadStatusBadge } from '../components/ui.jsx';
import { CadBtn } from '../components/forms.jsx';
import { getJobs, startAgent, pauseAgent } from '../api/client.js';
import useStore from '../store/index.js';

function CadScreenHead({ title, sub, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginBottom: 22, flexWrap: 'wrap', maxWidth: 1120, marginInline: 'auto' }}>
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0, letterSpacing: '-.01em' }}>{title}</h1>
        {sub && <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>{sub}</p>}
      </div>
      <div style={{ display: 'flex', gap: 10 }}>{children}</div>
    </div>
  );
}

function CadJobCard({ job, openJob }) {
  const needs = job.status === 'needs-decision';
  const live = ['tailoring', 'writing', 'submitting'].includes(job.status);
  return (
    <div
      className="cad-card-hover"
      onClick={() => needs ? openJob(job) : null}
      style={{
        display: 'flex', gap: 15, padding: 17, borderRadius: 15, background: 'var(--surface)',
        border: '1px solid ' + (needs ? 'color-mix(in srgb, var(--warn) 30%, transparent)' : 'var(--border)'),
        boxShadow: 'var(--shadow-sm)', cursor: needs ? 'pointer' : 'default', alignItems: 'center',
      }}
    >
      <CadAvatar name={job.company} size={48} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}>{job.title}</span>
          <CadStatusBadge status={job.status} step={live ? job.step : undefined} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 500 }}>{job.company}</span>
          <CadBoardTag board={job.board} />
          {job.location && (
            <span style={{ fontSize: 12.5, color: 'var(--ink-3)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <CadIcon name="pin" size={13} />{job.location}
            </span>
          )}
          {job.pay && (
            <span style={{ fontSize: 12.5, color: 'var(--ink-3)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <CadIcon name="cash" size={13} />{job.pay}
            </span>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 9 }}>
        <CadFitPill value={job.fit || job.fit_score || 0} />
        {needs
          ? <CadBtn size="sm" variant="soft" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }} icon="warn">Review</CadBtn>
          : <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{job.posted}</span>}
      </div>
    </div>
  );
}

export default function Automatic() {
  const { jobs, running, setJobs, openJob } = useStore();
  const setRunning = useStore((s) => s.setRunning);
  const [filter, setFilter] = useState('queue');

  useEffect(() => {
    getJobs().then((data) => {
      const list = Array.isArray(data) ? data : (data?.jobs || []);
      setJobs(list);
    }).catch(() => {});
  }, []);

  const handleToggle = async () => {
    try {
      if (running) { await pauseAgent(); setRunning(false); }
      else { await startAgent(); setRunning(true); }
    } catch (e) { setRunning(!running); }
  };

  const tabs = [
    { key: 'queue',   label: 'In queue'   },
    { key: 'needs',   label: 'Needs you'  },
    { key: 'applied', label: 'Applied'    },
    { key: 'all',     label: 'All'        },
  ];

  const matchFn = (j) => {
    if (filter === 'all') return true;
    if (filter === 'queue') return j.status === 'queued' || j.status === 'tailoring' || j.status === 'writing' || j.status === 'submitting' || j.status === 'reviewing';
    if (filter === 'needs') return j.status === 'needs-decision';
    if (filter === 'applied') return j.status === 'applied';
    return true;
  };

  const countFor = (key) => jobs.filter((j) => {
    if (key === 'all') return true;
    if (key === 'queue') return j.status === 'queued' || j.status === 'tailoring' || j.status === 'writing' || j.status === 'submitting' || j.status === 'reviewing';
    if (key === 'needs') return j.status === 'needs-decision';
    if (key === 'applied') return j.status === 'applied';
    return true;
  }).length;

  const list = jobs.filter(matchFn);

  return (
    <div>
      <CadScreenHead title="Automatic" sub="Cadence sources matching roles and works through them at your set pace.">
        <CadBtn variant="ghost" icon="sliders" size="sm">Sources</CadBtn>
        <CadBtn variant={running ? 'soft' : 'primary'} icon={running ? 'pause' : 'play'} size="sm" onClick={handleToggle}>
          {running ? 'Running' : 'Paused'}
        </CadBtn>
      </CadScreenHead>

      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 16, background: 'var(--surface-3)', padding: 4, borderRadius: 11, width: 'fit-content' }}>
          {tabs.map((tb) => {
            const cnt = countFor(tb.key);
            const active = filter === tb.key;
            return (
              <button key={tb.key} onClick={() => setFilter(tb.key)} style={{
                display: 'flex', alignItems: 'center', gap: 7, padding: '7px 14px', borderRadius: 8, border: 'none', cursor: 'pointer',
                fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 600,
                background: active ? 'var(--surface)' : 'transparent', color: active ? 'var(--ink)' : 'var(--ink-2)',
                boxShadow: active ? 'var(--shadow-sm)' : 'none',
              }}>
                {tb.label}
                <span style={{ fontSize: 11.5, color: active ? 'var(--accent-ink)' : 'var(--ink-3)', fontWeight: 700 }}>{cnt}</span>
              </button>
            );
          })}
        </div>
        {list.length === 0 ? (
          <div style={{ padding: '60px 40px', borderRadius: 18, border: '1px dashed var(--border-strong)', background: 'var(--surface)', textAlign: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
              <CadIcon name="bolt" size={24} />
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 600, color: 'var(--ink)' }}>No jobs in this view</div>
            <p style={{ maxWidth: 360, margin: '8px auto 0', fontSize: 13.5, color: 'var(--ink-2)' }}>Start the agent to begin sourcing and applying to roles.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {list.map((j) => <CadJobCard key={j.id} job={j} openJob={openJob} />)}
          </div>
        )}
      </div>
    </div>
  );
}
