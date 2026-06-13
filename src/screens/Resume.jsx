import React, { useState, useEffect } from 'react';
import { CadIcon, CadAvatar } from '../components/ui.jsx';
import { CadBtn, CadInput, CadSegment } from '../components/forms.jsx';
import { getResumes, uploadResume } from '../api/client.js';

// Mock data for when API returns nothing
const MOCK_RESUMES = [
  {
    id: 'r1', name: 'Master résumé', role: 'Frontend Engineer', isBase: true,
    fileType: 'pdf', fileName: 'Resume.pdf', uploaded: 'Upload your résumé',
    usedIn: 0,
    versions: [{ v: 'v1', date: 'Now', note: 'Upload to get started' }],
    categories: [],
  },
];

function CadFileGlyph({ type, size = 34 }) {
  const colors = { pdf: '#C0533B', docx: '#2C68C4', doc: '#2C68C4', txt: '#6B7280', rtf: '#6B7280', pages: '#D9913B' };
  const c = colors[(type || '').toLowerCase()] || '#6B7280';
  return (
    <div style={{ width: size, height: size, borderRadius: 8, background: `color-mix(in srgb, ${c} 16%, var(--surface-3))`, color: c, display: 'grid', placeItems: 'center', flexShrink: 0, fontSize: size * 0.26, fontWeight: 800, fontFamily: 'var(--font-ui)', letterSpacing: '.02em', textTransform: 'uppercase' }}>
      {(type || '').slice(0, 3)}
    </div>
  );
}

function CadUploadZone({ compact, onUpload }) {
  const [over, setOver] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;
    setLoading(true);
    try {
      const result = await uploadResume(file);
      if (onUpload) onUpload(result);
    } catch (e) {
      if (onUpload) onUpload({ id: Date.now(), name: file.name, fileType: file.name.split('.').pop(), fileName: file.name, versions: [{ v: 'v1', date: 'Just now', note: 'Newly uploaded' }], categories: [], usedIn: 0 });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
      style={{
        border: '1.5px dashed ' + (over ? 'var(--accent)' : 'var(--border-strong)'),
        borderRadius: 14, background: over ? 'var(--accent-soft)' : 'var(--surface-2)',
        padding: compact ? '16px 14px' : '30px 24px', textAlign: 'center', transition: 'all .15s', cursor: 'pointer',
      }}
    >
      <div style={{ width: compact ? 34 : 44, height: compact ? 34 : 44, borderRadius: 12, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 10px' }}>
        <CadIcon name="filePlus" size={compact ? 18 : 23} />
      </div>
      <div style={{ fontSize: compact ? 13 : 14.5, fontWeight: 600, color: 'var(--ink)' }}>
        {loading ? 'Uploading…' : compact ? 'Upload résumé' : 'Drop a résumé, or click to browse'}
      </div>
      {!compact && <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 5 }}>Cadence parses any format into your profile — nothing leaves your machine.</div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 12 }}>
        {['PDF', 'DOCX', 'DOC', 'TXT', 'RTF'].map((t) => (
          <span key={t} style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-3)', background: 'var(--surface-3)', padding: '3px 8px', borderRadius: 6 }}>{t}</span>
        ))}
      </div>
      <label style={{ display: 'block', marginTop: 8, cursor: 'pointer' }}>
        <input type="file" accept=".pdf,.docx,.doc,.txt,.rtf" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      </label>
    </div>
  );
}

function CadCategoryCard({ cat }) {
  return (
    <div style={{ padding: '16px 17px', borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)', breakInside: 'avoid', marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <CadIcon name={cat.icon || 'doc'} size={16} />
        </div>
        <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink)', flex: 1 }}>{cat.label}</span>
        <span style={{ fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600 }}>{(cat.items || []).length}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {cat.key === 'skills' ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(cat.items || []).map((it) => (
              <span key={it} style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', background: 'var(--surface-3)', padding: '5px 10px', borderRadius: 7 }}>{it}</span>
            ))}
          </div>
        ) : (
          (cat.items || []).map((it, i) => (
            <div key={i} style={{ display: 'flex', gap: 9, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
              <CadIcon name="dot" size={7} style={{ color: 'var(--accent)', marginTop: 7, flexShrink: 0 }} />
              <span>{it}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function CadDiff({ changes, layout = 'sidebyside' }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {(changes || []).map((ch, i) => (
        <div key={i} style={{ borderRadius: 14, border: '1px solid var(--border)', overflow: 'hidden', background: 'var(--surface)' }}>
          <div style={{ padding: '9px 16px', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)', fontSize: 12, fontWeight: 700, color: 'var(--ink-2)' }}>{ch.section}</div>
          {layout === 'sidebyside' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <div style={{ padding: '14px 16px', borderRight: '1px solid var(--border)' }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--ink-3)', letterSpacing: '.06em', marginBottom: 7 }}>BASE</div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.55 }}>{ch.base}</p>
              </div>
              <div style={{ padding: '14px 16px', background: 'var(--accent-softer)' }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--accent-ink)', letterSpacing: '.06em', marginBottom: 7 }}>TAILORED →</div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink)', lineHeight: 1.55 }}>{ch.tailored}</p>
              </div>
            </div>
          )}
          {layout === 'stacked' && (
            <div style={{ padding: 16 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--ink-3)', letterSpacing: '.06em', marginBottom: 6 }}>BASE</div>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.55, textDecoration: 'line-through', textDecorationColor: 'var(--border-strong)' }}>{ch.base}</p>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--accent-ink)', letterSpacing: '.06em', marginBottom: 6 }}>TAILORED</div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink)', lineHeight: 1.55 }}>{ch.tailored}</p>
            </div>
          )}
          {layout === 'inline' && (
            <div style={{ padding: 16 }}>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--ink)' }}>
                <span style={{ color: 'var(--ink-3)', textDecoration: 'line-through', textDecorationColor: 'var(--danger)' }}>{ch.base}</span>{' '}
                <span style={{ background: 'var(--accent-soft)', borderRadius: 4, padding: '0 3px', color: 'var(--accent-ink)', fontWeight: 600 }}>{ch.tailored}</span>
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function Resume({ resumeLayout = 'sidebyside' }) {
  const [resumes, setResumes] = useState([]);
  const [tailored, setTailored] = useState([]);
  const [selId, setSelId] = useState(null);
  const [tab, setTab] = useState('profile');
  const [expanded, setExpanded] = useState(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getResumes().then((data) => {
      const list = Array.isArray(data) ? data : (data?.resumes || []);
      setResumes(list.length ? list : MOCK_RESUMES);
      if (list.length) setSelId(list[0].id);
      else setSelId(MOCK_RESUMES[0].id);
      setTailored(data?.tailored || []);
    }).catch(() => {
      setResumes(MOCK_RESUMES);
      setSelId(MOCK_RESUMES[0].id);
    }).finally(() => setLoading(false));
  }, []);

  const allTypes = [...new Set(resumes.map((r) => (r.fileType || '').toUpperCase()))].filter(Boolean);
  const filteredResumes = resumes.filter((r) => {
    const q = query.trim().toLowerCase();
    const match = !q || (r.name + ' ' + (r.role || '') + ' ' + (r.fileName || '')).toLowerCase().includes(q);
    const typeMatch = !typeFilter || (r.fileType || '').toUpperCase() === typeFilter;
    return match && typeMatch;
  });
  const sel = resumes.find((r) => r.id === selId) || resumes[0];
  const cats = sel?.categories || [];
  const tailoredForSel = tailored.filter((t) => t.base === selId);

  const handleUpload = (newResume) => {
    setResumes((prev) => [newResume, ...prev]);
    setSelId(newResume.id);
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 1120, margin: '0 auto', padding: '60px', textAlign: 'center', color: 'var(--ink-3)' }}>
        <span className="cad-pulse">Loading résumés…</span>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginBottom: 22, maxWidth: 1120, marginInline: 'auto' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 600, color: 'var(--ink)', margin: 0, letterSpacing: '-.01em' }}>Résumé</h1>
          <p style={{ margin: '5px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>Upload any format — Cadence parses it into an adaptive, editable profile and tailors a copy per job.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <CadBtn variant="ghost" icon="ext" size="sm">Open folder</CadBtn>
        </div>
      </div>

      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'grid', gridTemplateColumns: '264px 1fr', gap: 20, alignItems: 'start' }}>
        {/* library rail */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <CadUploadZone compact onUpload={handleUpload} />
          <CadInput value={query} onChange={setQuery} icon="search" placeholder="Search résumés…" />
          {allTypes.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {allTypes.map((t) => (
                <button key={t} onClick={() => setTypeFilter(typeFilter === t ? null : t)} style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid ' + (typeFilter === t ? 'var(--accent)' : 'var(--border)'), background: typeFilter === t ? 'var(--accent-soft)' : 'var(--surface)', color: typeFilter === t ? 'var(--accent-ink)' : 'var(--ink-2)', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>{t}</button>
              ))}
            </div>
          )}
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.05em', padding: '4px 2px 0' }}>
            {filteredResumes.length} résumé{filteredResumes.length !== 1 ? 's' : ''}
          </div>
          {filteredResumes.map((r) => (
            <div key={r.id} style={{ borderRadius: 13, border: '1px solid ' + (r.id === selId ? 'var(--accent)' : 'var(--border)'), background: r.id === selId ? 'var(--accent-soft)' : 'var(--surface)', overflow: 'hidden', transition: 'all .15s' }}>
              <button onClick={() => setSelId(r.id)} className="cad-card-hover" style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '12px 13px', width: '100%', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' }}>
                <CadFileGlyph type={r.fileType} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                    {r.isBase && <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-ink)', background: 'var(--accent-soft)', padding: '2px 6px', borderRadius: 5, letterSpacing: '.04em' }}>BASE</span>}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 3 }}>{r.role} · used in {r.usedIn || 0}</div>
                </div>
              </button>
              {r.versions && r.versions.length > 0 && (
                <div style={{ padding: '0 13px 11px' }}>
                  <button onClick={() => setExpanded(expanded === r.id ? null : r.id)} className="cad-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 600, color: 'var(--ink-2)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                    <CadIcon name="chevR" size={13} style={{ transform: expanded === r.id ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }} />
                    {r.versions.length} version{r.versions.length > 1 ? 's' : ''}
                  </button>
                  {expanded === r.id && (
                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {r.versions.map((v, i) => (
                        <div key={v.v} style={{ display: 'flex', gap: 9, padding: '7px 9px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                          <span style={{ fontSize: 11, fontWeight: 800, color: i === 0 ? 'var(--accent-ink)' : 'var(--ink-3)', flexShrink: 0 }}>{v.v}</span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 11.5, color: 'var(--ink)', lineHeight: 1.35 }}>{v.note}</div>
                            <div style={{ fontSize: 10.5, color: 'var(--ink-3)', marginTop: 2 }}>{v.date}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {filteredResumes.length === 0 && (
            <div style={{ padding: '20px', textAlign: 'center', fontSize: 12.5, color: 'var(--ink-3)', border: '1px dashed var(--border-strong)', borderRadius: 12 }}>No résumés match.</div>
          )}
        </div>

        {/* main panel */}
        {sel ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
              <CadSegment
                value={tab}
                onChange={setTab}
                options={[
                  { key: 'profile', label: 'Parsed profile', icon: 'user' },
                  { key: 'tailored', label: `Tailored copies (${tailoredForSel.length})`, icon: 'spark' },
                ]}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: 'var(--ink-3)' }}>
                <CadFileGlyph type={sel.fileType} size={26} />
                <span>{sel.fileName}</span>
              </div>
            </div>

            {tab === 'profile' && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '13px 16px', borderRadius: 13, background: 'var(--accent-softer)', border: '1px solid var(--accent-line)', marginBottom: 16 }}>
                  <CadIcon name="spark" size={18} style={{ color: 'var(--accent)' }} />
                  <div style={{ flex: 1, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                    {cats.length > 0
                      ? <>Cadence detected <b style={{ color: 'var(--ink)' }}>{cats.length} categories</b> in this résumé.</>
                      : 'Upload a résumé to parse it into categories you can review and edit.'}
                  </div>
                  <CadBtn variant="ghost" size="sm" icon="filePlus">Add category</CadBtn>
                </div>
                {cats.length > 0 ? (
                  <div style={{ columnCount: 2, columnGap: 16 }}>
                    {cats.map((c) => <CadCategoryCard key={c.key} cat={c} />)}
                  </div>
                ) : (
                  <div style={{ padding: '50px 30px', borderRadius: 16, border: '1px dashed var(--border-strong)', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
                    No categories parsed yet. Upload a résumé to get started.
                  </div>
                )}
              </div>
            )}

            {tab === 'tailored' && (
              <div>
                {tailoredForSel.length === 0 ? (
                  <div style={{ padding: '50px 30px', borderRadius: 16, border: '1px dashed var(--border-strong)', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
                    No tailored copies yet. Cadence creates one automatically each time it applies.
                  </div>
                ) : tailoredForSel.map((t) => (
                  <div key={t.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '14px 16px', borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)', marginBottom: 16 }}>
                      <CadAvatar name={t.company} size={40} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>{t.role} · {t.company}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{t.summary}</div>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{t.date}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)' }}>{(t.changes || []).length} sections reframed · base preserved</span>
                    </div>
                    <CadDiff changes={t.changes} layout={resumeLayout} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: '60px 40px', borderRadius: 18, border: '1px dashed var(--border-strong)', textAlign: 'center', color: 'var(--ink-3)' }}>
            Select a résumé to view details.
          </div>
        )}
      </div>
    </div>
  );
}
