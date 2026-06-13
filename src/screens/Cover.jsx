import { useState, useEffect } from 'react';
import { getCovers } from '../api/client.js';
import { CadIcon, CadAvatar, CadFitPill } from '../components/ui.jsx';
import { CadBtn, CadInput, CadSegment } from '../components/forms.jsx';

const TONES = ['Professional', 'Conversational', 'Concise', 'Enthusiastic'];
const TONE_COLORS = {
  Professional:  'var(--accent)',
  Conversational:'var(--ok)',
  Concise:       'var(--info)',
  Enthusiastic:  'var(--warn)',
};

function TonePill({ tone }) {
  const c = TONE_COLORS[tone] || 'var(--ink-3)';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 99, background: `color-mix(in srgb, ${c} 14%, var(--surface))`, border: `1px solid color-mix(in srgb, ${c} 30%, transparent)`, fontSize: 11.5, fontWeight: 700, color: c }}>
      {tone}
    </span>
  );
}

function CoverRow({ letter, selected, onSelect }) {
  return (
    <button
      onClick={() => onSelect(letter)}
      className="cad-card-hover"
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', width: '100%',
        borderRadius: 12, border: '1px solid ' + (selected ? 'var(--accent)' : 'var(--border)'),
        background: selected ? 'var(--accent-soft)' : 'var(--surface)',
        cursor: 'pointer', textAlign: 'left', transition: 'all .15s',
      }}
    >
      <CadAvatar name={letter.company || '?'} size={38} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>{letter.company}</span>
          {letter.starred && <CadIcon name="spark" size={13} style={{ color: 'var(--warn)', flexShrink: 0 }} />}
        </div>
        <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{letter.role}</div>
        <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <TonePill tone={letter.tone || 'Professional'} />
          <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{letter.words || 0} words</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
        <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>
          {letter.created_at ? new Date(letter.created_at).toLocaleDateString() : ''}
        </span>
      </div>
    </button>
  );
}

function CoverPreview({ letter, onCopy }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(letter.content || '').then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
    if (onCopy) onCopy();
  };
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CadAvatar name={letter.company || '?'} size={44} />
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)' }}>{letter.role}</div>
            <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>
              {letter.company}
              {letter.tone && <> · <TonePill tone={letter.tone} /></>}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 9 }}>
          <CadBtn variant="ghost" size="sm" icon="ext">Export PDF</CadBtn>
          <CadBtn variant={copied ? 'ghost' : 'soft'} size="sm" icon={copied ? 'check' : 'doc'} onClick={handleCopy}>
            {copied ? 'Copied!' : 'Copy text'}
          </CadBtn>
        </div>
      </div>

      <div style={{ padding: '26px 28px', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)', lineHeight: 1.75, fontSize: 14, color: 'var(--ink)', fontFamily: 'Georgia, "Times New Roman", serif', whiteSpace: 'pre-wrap', minHeight: 280 }}>
        {letter.content || <span style={{ color: 'var(--ink-3)' }}>No content available.</span>}
      </div>

      <div style={{ display: 'flex', gap: 14, marginTop: 12, fontSize: 12.5, color: 'var(--ink-3)' }}>
        <span>{letter.words || 0} words</span>
        <span>·</span>
        <span>Generated {letter.created_at ? new Date(letter.created_at).toLocaleDateString() : 'unknown'}</span>
      </div>
    </div>
  );
}

const MOCK_COVERS = [
  {
    id: 'c1', company: 'Acme Corp', role: 'Senior Frontend Engineer', tone: 'Professional',
    words: 287, starred: true, created_at: new Date().toISOString(),
    content: 'Dear Hiring Manager,\n\nI am writing to express my strong interest in the Senior Frontend Engineer position at Acme Corp. With over five years of experience building scalable React applications and a passion for crafting accessible user interfaces, I believe I would be a valuable addition to your team.\n\nIn my most recent role at TechStart Inc., I led the redesign of our core product dashboard, reducing page load times by 40% and improving the user satisfaction score from 3.2 to 4.7. I have hands-on experience with the technologies listed in your job description — TypeScript, React, Tailwind CSS, and modern state management patterns.\n\nI am particularly drawn to Acme Corp\'s commitment to developer experience and your open-source contributions. I would welcome the opportunity to discuss how my background aligns with your goals.\n\nThank you for your consideration.\n\nSincerely,',
  },
  {
    id: 'c2', company: 'Bright Labs', role: 'Full Stack Developer', tone: 'Conversational',
    words: 214, starred: false, created_at: new Date(Date.now() - 86400000).toISOString(),
    content: 'Hi there,\n\nI came across the Full Stack Developer role at Bright Labs and had to reach out — the work you\'re doing with real-time collaborative tools really resonates with me.\n\nI\'ve spent the last three years working across the stack, most recently building REST APIs in Python FastAPI and pairing them with React frontends. I\'m comfortable moving between the database layer and the UI, which I think maps well to what you\'re looking for.\n\nI\'d love to learn more about the team and the problems you\'re currently solving. Happy to jump on a call whenever works for you.\n\nCheers,',
  },
];

export default function CadCover() {
  const [covers, setCovers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [toneFilter, setToneFilter] = useState(null);
  const [starOnly, setStarOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCovers().then((data) => {
      const list = Array.isArray(data) ? data : (data?.covers || []);
      const result = list.length ? list : MOCK_COVERS;
      setCovers(result);
      setSelected(result[0] || null);
    }).catch(() => {
      setCovers(MOCK_COVERS);
      setSelected(MOCK_COVERS[0]);
    }).finally(() => setLoading(false));
  }, []);

  const filtered = covers.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchQ = !q || (c.company + ' ' + c.role).toLowerCase().includes(q);
    const matchT = !toneFilter || c.tone === toneFilter;
    const matchS = !starOnly || c.starred;
    return matchQ && matchT && matchS;
  });

  if (loading) {
    return <div style={{ maxWidth: 1120, margin: '0 auto', padding: '60px', textAlign: 'center', color: 'var(--ink-3)' }}>Loading…</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginBottom: 22, maxWidth: 1120, marginInline: 'auto' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0, letterSpacing: '-.01em' }}>Cover letters</h1>
          <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>
            Every application gets a tailored letter — browse, copy, or export yours here.
          </p>
        </div>
        <CadBtn variant="ghost" icon="ext" size="sm">Open folder</CadBtn>
      </div>

      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'grid', gridTemplateColumns: '280px 1fr', gap: 20, alignItems: 'start' }}>
        {/* Sidebar list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <CadInput value={search} onChange={setSearch} icon="search" placeholder="Search letters…" />

          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => setStarOnly(!starOnly)}
              style={{ padding: '5px 11px', borderRadius: 8, border: '1px solid ' + (starOnly ? 'var(--warn)' : 'var(--border)'), background: starOnly ? 'color-mix(in srgb, var(--warn) 14%, var(--surface))' : 'var(--surface)', color: starOnly ? 'var(--warn)' : 'var(--ink-2)', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <CadIcon name="spark" size={12} /> Starred
            </button>
            {TONES.map((t) => (
              <button key={t}
                onClick={() => setToneFilter(toneFilter === t ? null : t)}
                style={{ padding: '5px 11px', borderRadius: 8, border: '1px solid ' + (toneFilter === t ? TONE_COLORS[t] : 'var(--border)'), background: toneFilter === t ? `color-mix(in srgb, ${TONE_COLORS[t]} 14%, var(--surface))` : 'var(--surface)', color: toneFilter === t ? TONE_COLORS[t] : 'var(--ink-2)', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
              >
                {t}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.05em', padding: '4px 2px 0' }}>
            {filtered.length} letter{filtered.length !== 1 ? 's' : ''}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', fontSize: 12.5, color: 'var(--ink-3)', border: '1px dashed var(--border-strong)', borderRadius: 12 }}>
                No letters match your filters.
              </div>
            ) : filtered.map((c) => (
              <CoverRow key={c.id} letter={c} selected={selected?.id === c.id} onSelect={setSelected} />
            ))}
          </div>
        </div>

        {/* Preview pane */}
        <div>
          {selected ? (
            <CoverPreview letter={selected} />
          ) : (
            <div style={{ padding: '60px 40px', borderRadius: 18, border: '1px dashed var(--border-strong)', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
              <CadIcon name="pen" size={32} style={{ color: 'var(--ink-3)', margin: '0 auto 12px' }} />
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)', marginBottom: 6 }}>Select a cover letter</div>
              <div>Cadence writes a tailored letter for every application. They'll appear here.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
