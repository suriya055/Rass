import { useEffect, useState, useRef } from 'react';
import Layout from '../components/layout/Layout';
import Badge from '../components/ui/Badge';
import { toast } from '../components/ui/Toast';
import { SkeletonTable } from '../components/ui/Skeleton';
import api from '../api/axios';
import useAuthStore from '../store/authStore';

const STATUS_OPTIONS = ['new', 'contacted', 'interested', 'enrolled', 'dropped'];

/* ── Lead Notes Drawer ─────────────────────────── */
function LeadDrawer({ lead, onClose }) {
  const [notes, setNotes] = useState(lead.notes ? [{ text: lead.notes, time: lead.createdAt }] : []);
  const [newNote, setNewNote] = useState('');
  const [status, setStatus] = useState(lead.status);
  const [course, setCourse] = useState(lead.courseInterest || '');
  const [saving, setSaving] = useState(false);
  const { staff } = useAuthStore();
  const isAdmin = staff?.role === 'ADMIN';
  const [consent, setConsent] = useState(lead.consentStatus || 'unknown');

  const saveNote = async () => {
    if (!newNote.trim()) return;
    setSaving(true);
    try {
      await api.patch(`/leads/${lead._id}`, { notes: newNote });
      setNotes(prev => [...prev, { text: newNote, time: new Date() }]);
      setNewNote('');
      toast.success('Note saved');
    } catch { toast.error('Failed to save note'); }
    finally { setSaving(false); }
  };

  const updateCourse = async () => {
    setSaving(true);
    try {
      await api.patch(`/leads/${lead._id}`, { courseInterest: course });
      toast.success('Course updated');
    } catch { toast.error('Failed to update course'); }
    finally { setSaving(false); }
  };

  const changeStatus = async (s) => {
    setStatus(s);
    try {
      await api.patch(`/leads/${lead._id}`, { status: s });
      toast.success('Status updated', `Lead marked as ${s}`);
    } catch { toast.error('Failed to update status'); }
  };

  const updateConsent = async (next) => {
    setConsent(next);
    try {
      await api.patch(`/leads/${lead._id}/consent`, { consentStatus: next });
      toast.success('Consent updated', `Lead marked as ${next.replace('_', ' ')}`);
    } catch (err) {
      toast.error('Failed to update consent', err.response?.data?.message || err.message);
    }
  };

  const consentBadge = (status) => {
    if (status === 'opted_in') return { class: 'badge-success', label: 'Opted-in' };
    if (status === 'opted_out') return { class: 'badge-danger', label: 'Opted-out' };
    return { class: 'badge-muted', label: 'Unknown' };
  };

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="drawer">
        <div className="drawer-header">
          <div className="drawer-title">👤 {lead.name}</div>
          <button className="drawer-close" onClick={onClose}>✕</button>
        </div>
        <div className="drawer-body">
          {/* Lead Details */}
          <div className="card" style={{ padding: 16 }}>
            <div className="card-title" style={{ marginBottom: 12 }}>Lead Details</div>
            <div className="lead-detail-grid">
              <div className="lead-detail-item">
                <label>Phone</label>
                <span>{lead.phone}</span>
              </div>
              <div className="lead-detail-item">
                <label>Source</label>
                <span>{lead.source}</span>
              </div>
              <div className="lead-detail-item">
                <label>Consent</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
                  <Badge custom={consentBadge(consent)} />
                  {isAdmin ? (
                    <select
                      className="form-select"
                      style={{ maxWidth: 150, fontSize: 12, padding: '6px 10px' }}
                      value={consent}
                      onChange={(e) => updateConsent(e.target.value)}
                    >
                      <option value="unknown">Unknown</option>
                      <option value="opted_in">Opted-in</option>
                      <option value="opted_out">Opted-out</option>
                    </select>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Admin only</span>
                  )}
                </div>
              </div>
              <div className="lead-detail-item">
                <label>Created</label>
                <span>{new Date(lead.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="lead-detail-item" style={{ gridColumn: 'span 2', marginTop: 8 }}>
                <label>Course Interest</label>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <input 
                    className="form-input" 
                    value={course} 
                    onChange={e => setCourse(e.target.value)} 
                    placeholder="e.g. B.Tech CSE"
                    style={{ flex: 1, fontSize: 13 }}
                  />
                  <button className="btn btn-primary btn-sm" onClick={updateCourse} disabled={saving}>
                    {saving ? '...' : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Status Change */}
          <div className="card" style={{ padding: 16 }}>
            <div className="card-title" style={{ marginBottom: 10 }}>Pipeline Status</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {STATUS_OPTIONS.map(s => (
                <button
                  key={s}
                  onClick={() => changeStatus(s)}
                  className="btn btn-sm"
                  style={{
                    background: status === s ? 'var(--primary)' : 'var(--bg-elevated)',
                    color: status === s ? 'white' : 'var(--text-secondary)',
                    border: status === s ? '1px solid var(--primary)' : '1px solid var(--border)',
                  }}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="card" style={{ padding: 16 }}>
            <div className="card-title" style={{ marginBottom: 12 }}>📝 Notes & Timeline</div>
            <div className="notes-timeline">
              <div className="note-item">
                <div className="note-bullet" style={{ background: 'var(--success)' }} />
                <div className="note-content">
                  <div className="note-text">Lead created via {lead.source}</div>
                  <div className="note-meta">{new Date(lead.createdAt).toLocaleString()}</div>
                </div>
              </div>
              {notes.map((n, i) => (
                <div className="note-item" key={i}>
                  <div className="note-bullet" />
                  <div className="note-content">
                    <div className="note-text">{n.text}</div>
                    <div className="note-meta">{new Date(n.time).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="add-note-box" style={{ marginTop: 14 }}>
              <textarea
                className="form-textarea"
                placeholder="Add a note..."
                value={newNote}
                onChange={e => setNewNote(e.target.value)}
                rows={2}
                id="lead-note-input"
              />
              <button className="btn btn-primary btn-sm" onClick={saveNote} disabled={saving} id="save-note-btn">
                {saving ? '...' : '+ Add'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ── Main Leads Page ───────────────────────────── */
export default function Leads() {
  const { staff } = useAuthStore();
  const isAdmin = staff?.role === 'ADMIN';
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState({ status: '', search: '' });
  const [selectedLead, setSelectedLead] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [showCreate, setShowCreate] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', phone: '', courseInterest: '', notes: '' });
  const LIMIT = 20;

  const load = () => {
    const params = new URLSearchParams({ page, limit: LIMIT });
    if (filter.status) params.set('status', filter.status);
    if (filter.search) params.set('search', filter.search);
    setLoading(true);
    api.get(`/leads?${params}`)
      .then(({ data }) => { setLeads(data.data || []); setTotal(data.pagination?.total || 0); })
      .catch(() => toast.error('Failed to load leads'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page, filter]);

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setLoading(true);
    try {
      const { data } = await api.post('/leads/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const { created, skipped, total } = data.data;
      toast.success('Import Complete', `Added ${created} new leads. (Total: ${total}, Skipped: ${skipped} duplicates)`);
      load();
    } catch (err) {
      toast.error('Import Failed', err.response?.data?.message || 'Check CSV format');
    } finally {
      setLoading(false);
      e.target.value = ''; // Reset input
    }
  };

  const updateStatus = async (id, status) => {
    await api.patch(`/leads/${id}`, { status });
    toast.success('Status updated');
    load();
  };

  const deleteLead = async (id) => {
    if (!confirm('Delete this lead?')) return;
    await api.delete(`/leads/${id}`);
    toast.success('Lead deleted');
    setSelected(prev => { const s = new Set(prev); s.delete(id); return s; });
    load();
  };

  const createLead = async (e) => {
    e.preventDefault();
    try {
      await api.post('/leads', newLead);
      toast.success('Lead created!', `${newLead.name} added to pipeline`);
      setShowCreate(false);
      setNewLead({ name: '', phone: '', courseInterest: '', notes: '' });
      load();
    } catch (err) {
      toast.error('Failed to create lead', err.response?.data?.message);
    }
  };

  const exportCSV = () => {
    window.open('/api/leads/export/csv', '_blank');
    toast.info('Exporting CSV', 'Download will start shortly');
  };

  // Bulk actions
  const toggleSelect = (id) => setSelected(prev => {
    const s = new Set(prev);
    s.has(id) ? s.delete(id) : s.add(id);
    return s;
  });
  const toggleAll = () => setSelected(selected.size === leads.length ? new Set() : new Set(leads.map(l => l._id)));

  const bulkUpdateStatus = async (status) => {
    await Promise.all([...selected].map(id => api.patch(`/leads/${id}`, { status })));
    toast.success(`${selected.size} leads marked as ${status}`);
    setSelected(new Set());
    load();
  };

  const bulkDelete = async () => {
    if (!confirm(`Delete ${selected.size} leads?`)) return;
    await Promise.all([...selected].map(id => api.delete(`/leads/${id}`)));
    toast.success(`${selected.size} leads deleted`);
    setSelected(new Set());
    load();
  };

  const fileInputRef = useRef();

  return (
    <Layout
      title="Leads Tracker"
      subtitle={`${total} students in admission pipeline`}
      actions={
        <div style={{ display: 'flex', gap: 8 }}>
          <input type="file" hidden ref={fileInputRef} accept=".csv" onChange={handleImport} />
          <button className="btn btn-ghost btn-sm" onClick={() => fileInputRef.current.click()} id="btn-import-csv">📥 Import CSV</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowCreate(!showCreate)} id="btn-add-lead">➕ Add Lead</button>
          <button className="btn btn-whatsapp btn-sm" onClick={exportCSV} id="btn-export-csv">⬇ Export List</button>
        </div>
      }
    >
      {/* CSV Help Banner */}
      <div className="card" style={{ marginBottom: 20, background: 'var(--primary-dim)', border: '1px dashed var(--primary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 24 }}>💡</span>
          <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
            <strong>Bulk Import Tip:</strong> Upload a CSV with headers: <code>Name, Phone, Course, Notes</code>. 
            Numbers will be automatically formatted to <code>+91XXXXXXXXXX</code> if missing.
          </div>
        </div>
      </div>
      {/* Create Lead Form */}
      {showCreate && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-title" style={{ marginBottom: 16 }}>➕ Add Manual Lead</div>
          <form onSubmit={createLead} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[['name','Name *','Student name'],['phone','Phone *','+91XXXXXXXXXX'],['courseInterest','Course Interest','e.g. B.Tech CSE'],['notes','Notes','Optional']].map(([k,l,p]) => (
              <div className="form-group" key={k}>
                <label className="form-label">{l}</label>
                <input className="form-input" value={newLead[k]} onChange={e => setNewLead({...newLead,[k]:e.target.value})} placeholder={p} required={k==='name'||k==='phone'} id={`lead-${k}`} />
              </div>
            ))}
            <div style={{ display:'flex', gap:8, gridColumn:'span 2' }}>
              <button className="btn btn-primary" type="submit" id="create-lead-btn">Create Lead</button>
              <button className="btn btn-ghost" type="button" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="filters-bar">
        <input className="form-input" style={{ maxWidth: 220 }} placeholder="🔍 Search name/phone..." value={filter.search} onChange={e => setFilter({...filter, search: e.target.value})} id="leads-search" />
        <select className="form-select" style={{ maxWidth: 160 }} value={filter.status} onChange={e => setFilter({...filter, status: e.target.value})} id="leads-filter-status">
          <option value="">All Status</option>
          {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" onClick={() => { setFilter({ status: '', search: '' }); setPage(1); }}>Reset</button>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>{total} total</span>
      </div>

      {/* Bulk Action Bar */}
      {selected.size > 0 && (
        <div className="bulk-action-bar">
          <span className="bulk-count">{selected.size} selected</span>
          <div className="bulk-actions">
            {STATUS_OPTIONS.map(s => (
              <button key={s} className="btn btn-sm btn-ghost" onClick={() => bulkUpdateStatus(s)}>
                Mark {s}
              </button>
            ))}
            <button className="btn btn-sm btn-danger" onClick={bulkDelete}>🗑 Delete</button>
            <button className="btn btn-sm btn-ghost" onClick={() => setSelected(new Set())}>✕ Deselect</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th style={{ paddingLeft: 16, width: 36 }}>
                  <input type="checkbox" checked={selected.size === leads.length && leads.length > 0} onChange={toggleAll} />
                </th>
                <th>#</th><th>Name</th><th>Phone</th><th>Course Interest</th><th>Source</th><th>Consent</th><th>Status</th><th>Created</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10}><SkeletonTable rows={6} cols={8} /></td></tr>
              ) : leads.length === 0 ? (
                <tr><td colSpan={10}>
                  <div className="empty-state">
                    <div className="empty-state-icon">🎯</div>
                    <h3>No leads yet</h3>
                    <p>Leads are auto-collected from WhatsApp conversations.</p>
                  </div>
                </td></tr>
              ) : leads.map((lead, i) => (
                <tr key={lead._id} id={`lead-row-${lead._id}`} style={selected.has(lead._id) ? { background: 'var(--primary-dim)' } : {}}>
                  <td style={{ paddingLeft: 16 }}>
                    <input type="checkbox" checked={selected.has(lead._id)} onChange={() => toggleSelect(lead._id)} />
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{(page-1)*LIMIT+i+1}</td>
                  <td>
                    <span
                      style={{ fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer', textDecoration: 'underline dotted' }}
                      onClick={() => setSelectedLead(lead)}
                    >
                      {lead.name}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{lead.phone}</td>
                  <td>{lead.courseInterest || '—'}</td>
                  <td><Badge status={lead.source} /></td>
                  <td>
                    <Badge custom={
                      lead.consentStatus === 'opted_in'
                        ? { class: 'badge-success', label: 'Opted-in' }
                        : lead.consentStatus === 'opted_out'
                          ? { class: 'badge-danger', label: 'Opted-out' }
                          : { class: 'badge-muted', label: 'Unknown' }
                    } />
                  </td>
                  <td>
                    <select className="form-select" style={{ padding:'3px 8px', fontSize:12, width:'auto' }} value={lead.status} onChange={e => updateStatus(lead._id, e.target.value)} id={`lead-status-${lead._id}`}>
                      {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
                    </select>
                  </td>
                  <td style={{ fontSize: 12 }}>{new Date(lead.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div style={{ display:'flex', gap:4 }}>
                      <button className="btn btn-sm btn-ghost" onClick={() => setSelectedLead(lead)} id={`btn-view-${lead._id}`} title="Open notes">📝</button>
                      <button className="btn btn-sm btn-danger" onClick={() => deleteLead(lead._id)} id={`btn-del-${lead._id}`}>🗑</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {total > LIMIT && (
        <div style={{ display:'flex', gap:8, justifyContent:'center', marginTop:16 }}>
          <button className="btn btn-ghost btn-sm" disabled={page===1} onClick={() => setPage(page-1)}>← Prev</button>
          <span style={{ color:'var(--text-muted)', fontSize:13, lineHeight:'32px' }}>Page {page} of {Math.ceil(total/LIMIT)}</span>
          <button className="btn btn-ghost btn-sm" disabled={page>=Math.ceil(total/LIMIT)} onClick={() => setPage(page+1)}>Next →</button>
        </div>
      )}

      {/* Lead Notes Drawer */}
      {selectedLead && <LeadDrawer lead={selectedLead} onClose={() => { setSelectedLead(null); load(); }} />}
    </Layout>
  );
}
