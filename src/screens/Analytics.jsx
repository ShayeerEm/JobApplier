import { useEffect, useState } from 'react';
import { getJobs } from '../api/client.js';
import useStore from '../store/index.js';
import { CadIcon } from '../components/ui.jsx';

const BOARDS = {
  Seek:     { tint: '#E63946' },
  LinkedIn: { tint: '#2C68C4' },
  Indeed:   { tint: '#2557A7' },
};

function StatCard({ label, value, sub, icon, accent }) {
  return (
    <div style={{ flex: 1, padding: '18px 20px', borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <CadIcon name={icon} size={16} style={{ color: accent || 'var(--ink-3)' }} />
        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-2)' }}>{label}</span>
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 600, color: 'var(--ink)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 5 }}>{sub}</div>}
    </div>
  );
}

function BarChart({ data, maxVal, color, height = 80 }) {
  const max = maxVal || Math.max(...data.map((d) => d.value), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height }}>
      {data.map((d, i) => {
        const h = Math.max(3, Math.round((d.value / max) * height));
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <div title={`${d.label}: ${d.value}`} style={{ width: '100%', height: h, borderRadius: '4px 4px 0 0', background: d.value === 0 ? 'var(--border)' : color || 'var(--accent)', transition: 'height .4s var(--ease)' }} />
            {d.label && <span style={{ fontSize: 10.5, color: 'var(--ink-3)', fontWeight: 600 }}>{d.label}</span>}
          </div>
        );
      })}
    </div>
  );
}

function FunnelRow({ label, value, max, index }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  const colors = ['var(--accent)', 'var(--accent)', 'var(--ok)', 'var(--ok)', 'var(--info)', 'var(--warn)'];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12 }}>
      <div style={{ width: 120, fontSize: 12.5, color: 'var(--ink-2)', fontWeight: 500, textAlign: 'right', flexShrink: 0 }}>{label}</div>
      <div style={{ flex: 1, height: 28, borderRadius: 8, background: 'var(--surface-3)', overflow: 'hidden', position: 'relative' }}>
        <div style={{ width: pct + '%', height: '100%', background: colors[index % colors.length], borderRadius: 8, transition: 'width .5s var(--ease)' }} />
      </div>
      <div style={{ width: 40, fontSize: 13, fontWeight: 700, color: 'var(--ink)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    </div>
  );
}

export default function CadAnalytics() {
  const jobs = useStore((s) => s.jobs);
  const setJobs = useStore((s) => s.setJobs);

  useEffect(() => {
    getJobs().then(setJobs).catch(() => {});
  }, []);

  const applied = jobs.filter((j) => j.status === 'applied');
  const skipped = jobs.filter((j) => j.status === 'skipped');
  const avgFit = jobs.length ? Math.round(jobs.reduce((s, j) => s + j.fit_score, 0) / jobs.length) : 0;
  const boardCounts = Object.fromEntries(Object.keys(BOARDS).map((b) => [b, applied.filter((j) => j.board === b).length]));
  const maxBoard = Math.max(...Object.values(boardCounts), 1);

  // Weekly chart — last 7 days
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const today = new Date();
  const weekData = weekDays.map((day, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    const dayApplied = applied.filter((j) => {
      if (!j.applied_at) return false;
      const jd = new Date(j.applied_at);
      return jd.toDateString() === d.toDateString();
    }).length;
    return { label: day, value: dayApplied };
  });

  // Funnel data
  const funnelData = [
    { label: 'Jobs scanned', value: jobs.length },
    { label: 'Fit ≥ 70%', value: jobs.filter((j) => j.fit_score >= 70).length },
    { label: 'Applied', value: applied.length },
    { label: 'Responses', value: 0 },
    { label: 'Interviews', value: 0 },
  ];
  const funnelMax = funnelData[0].value || 1;

  return (
    <div>
      <div style={{ marginBottom: 22, maxWidth: 1120, marginInline: 'auto' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0 }}>Analytics &amp; insights</h1>
        <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>Your application pipeline at a glance.</p>
      </div>

      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Stats row */}
        <div style={{ display: 'flex', gap: 14 }}>
          <StatCard label="Total applied" value={applied.length} sub="all time" icon="checkCircle" accent="var(--ok)" />
          <StatCard label="Avg fit score" value={avgFit + '%'} sub="across all jobs" icon="shield" accent="var(--accent)" />
          <StatCard label="Skipped" value={skipped.length} sub="below threshold" icon="x" />
          <StatCard label="Response rate" value="—" sub="track replies" icon="pen" />
        </div>

        {/* Charts row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
          {/* Applications per day */}
          <div style={{ padding: '22px', borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--ink)', margin: 0 }}>Applications this week</h2>
              <span style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>Past 7 days</span>
            </div>
            <BarChart data={weekData} color="var(--accent)" height={100} />
          </div>

          {/* By board */}
          <div style={{ padding: '22px', borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
            <h2 style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--ink)', margin: '0 0 18px' }}>By job board</h2>
            {Object.entries(boardCounts).map(([board, count]) => (
              <div key={board} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                <span style={{ width: 9, height: 9, borderRadius: 99, background: BOARDS[board]?.tint || '#888', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{board}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{count}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: 'var(--surface-3)' }}>
                    <div style={{ width: maxBoard ? (count / maxBoard * 100) + '%' : '0%', height: '100%', borderRadius: 99, background: BOARDS[board]?.tint || 'var(--accent)', transition: 'width .5s var(--ease)' }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Funnel */}
        <div style={{ padding: '22px', borderRadius: 18, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
          <h2 style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--ink)', margin: '0 0 20px' }}>Application funnel</h2>
          {funnelData.map((row, i) => (
            <FunnelRow key={row.label} label={row.label} value={row.value} max={funnelMax} index={i} />
          ))}
          <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 10, background: 'var(--accent-softer)', border: '1px solid var(--accent-line)', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            <CadIcon name="spark" size={14} style={{ color: 'var(--accent)', display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            Track responses and interviews manually to see your full conversion funnel.
          </div>
        </div>
      </div>
    </div>
  );
}
