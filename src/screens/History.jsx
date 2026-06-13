import { useEffect, useState } from 'react';
import { getJobs } from '../api/client.js';
import useStore from '../store/index.js';
import { CadIcon, CadAvatar, CadFitPill, CadStatusBadge, CadBoardTag } from '../components/ui.jsx';
import { CadBtn } from '../components/forms.jsx';

const STATUS_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'applied', label: 'Applied' },
  { key: 'skipped', label: 'Skipped' },
  { key: 'needs-decision', label: 'Needs review' },
];

function HistoryRow({ job, onOpen }) {
  const applied = job.status === 'applied';
  const skipped = job.status === 'skipped';
  const flagged = job.status === 'needs-decision';
  return (
    <div onClick={() => onOpen(job)} className="cad-row-hover"
      style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}>
      <CadAvatar name={job.company || '?'} size={40} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>{job.title}</span>
          <CadStatusBadge status={job.status} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{job.company}</span>
          <CadBoardTag board={job.board} />
          <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{job.location}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
        <CadFitPill value={job.fit_score} />
        <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>
          {applied && job.applied_at ? `Applied ${new Date(job.applied_at).toLocaleDateString()}` : job.created_at ? new Date(job.created_at).toLocaleDateString() : ''}
        </span>
      </div>
    </div>
  );
}

export default function CadHistory() {
  const { openDetail, jobs, setJobs } = useStore();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getJobs().then((data) => {
      setJobs(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const filtered = jobs.filter((j) => {
    const matchFilter = filter === 'all' || j.status === filter;
    const matchSearch = !search || j.title.toLowerCase().includes(search.toLowerCase()) || j.company.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const appliedCount = jobs.filter((j) => j.status === 'applied').length;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginBottom: 22, flexWrap: 'wrap', maxWidth: 1120, marginInline: 'auto' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0 }}>History</h1>
          <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>
            {appliedCount} application{appliedCount !== 1 ? 's' : ''} submitted · {jobs.length} total jobs tracked
          </p>
        </div>
      </div>

      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        {/* Filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {STATUS_OPTIONS.map((opt) => (
              <button key={opt.key} onClick={() => setFilter(opt.key)}
                style={{ padding: '7px 13px', borderRadius: 99, border: '1px solid ' + (filter === opt.key ? 'var(--accent)' : 'var(--border-strong)'), background: filter === opt.key ? 'var(--accent-soft)' : 'var(--surface-2)', color: filter === opt.key ? 'var(--accent-ink)' : 'var(--ink-2)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-ui)' }}>
                {opt.label}
              </button>
            ))}
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 9, padding: '8px 13px', borderRadius: 11, border: '1px solid var(--border-strong)', background: 'var(--surface-2)', maxWidth: 280 }}>
            <CadIcon name="search" size={15} style={{ color: 'var(--ink-3)', flexShrink: 0 }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs…"
              style={{ border: 'none', background: 'transparent', fontSize: 13.5, color: 'var(--ink)', outline: 'none', flex: 1, fontFamily: 'var(--font-ui)' }} />
          </div>
        </div>

        {/* Table */}
        <div style={{ borderRadius: 16, border: '1px solid var(--border)', background: 'var(--surface)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13 }}>Loading…</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '50px 30px', textAlign: 'center' }}>
              <CadIcon name="clock" size={32} style={{ color: 'var(--ink-3)', margin: '0 auto 12px' }} />
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)', marginBottom: 6 }}>No jobs here yet</div>
              <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>Start Cadence or apply manually to see your history.</div>
            </div>
          ) : (
            filtered.map((job) => <HistoryRow key={job.id} job={job} onOpen={openDetail} />)
          )}
        </div>
      </div>
    </div>
  );
}
