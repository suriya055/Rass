import { useEffect, useState, useRef, useCallback } from 'react';
import Layout from '../components/layout/Layout';
import Badge from '../components/ui/Badge';
import { toast } from '../components/ui/Toast';
import { SkeletonList } from '../components/ui/Skeleton';
import api from '../api/axios';

const FILE_ICONS = { pdf: '📄', docx: '📝', txt: '📃', manual: '✏️' };

export default function KnowledgeBase() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [filter, setFilter] = useState('all');
  const fileRef = useRef();

  const load = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const { data } = await api.get('/kb');
      setDocs(data.data || []);
    } catch (err) {
      toast.error('Failed to load KB', 'Is the backend server running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Poll for processing status if any doc is not 'ready' or 'failed'
  useEffect(() => {
    const hasActive = docs.some((d) => d.status === 'processing' || d.status === 'uploading');
    if (!hasActive) return;
    const timer = setInterval(() => load(true), 3000);
    return () => clearInterval(timer);
  }, [docs, load]);

  const uploadFile = async (file) => {
    const allowed = ['pdf', 'docx', 'txt'];
    const ext = file.name.split('.').pop().toLowerCase();
    if (!allowed.includes(ext)) {
      return toast.warning('Invalid file type', 'Only PDF, DOCX, and TXT are supported.');
    }

    setUploading(true);
    const form = new FormData();
    form.append('file', file);
    form.append('title', file.name.replace(/\.[^/.]+$/, ''));
    
    try {
      await api.post('/kb/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.info('Uploading...', 'Document is being processed into chunks.');
      load(true);
    } catch (e) {
      toast.error('Upload failed', e.response?.data?.message || 'Check your file size.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualTitle || !manualContent) return;
    setUploading(true);
    try {
      await api.post('/kb/manual', { title: manualTitle, content: manualContent });
      toast.success('Content Added', 'Manual entry is now part of Knowledge Base.');
      setManualTitle(''); setManualContent('');
      setManualMode(false);
      load(true);
    } catch (e) {
      toast.error('Failed to add manual content');
    } finally {
      setUploading(false);
    }
  };

  const flagDoc = async (id) => {
    try {
      await api.patch(`/kb/${id}/flag`);
      toast.warning('Document Flagged', 'Marked as outdated for the AI bot.');
      load(true);
    } catch { toast.error('Action failed'); }
  };

  const retryDoc = async (id) => {
    try {
      await api.post(`/kb/${id}/retry`);
      toast.info('Retry started', 'Document is being re-processed.');
      load(true);
    } catch (e) {
      toast.error('Retry failed', e.response?.data?.message || e.message);
    }
  };

  const deleteDoc = async (id) => {
    if (!window.confirm('Delete this document from the knowledge base? This action cannot be undone.')) return;
    try {
      await api.delete(`/kb/${id}`);
      toast.success('Document Deleted');
      load(true);
    } catch { toast.error('Delete failed'); }
  };

  const filtered = filter === 'all' ? docs : docs.filter((d) => d.status === filter);

  return (
    <Layout
      title="Knowledge Base"
      subtitle="Manage information that powers your AI assistant's brain"
      actions={
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setManualMode(!manualMode)} id="btn-manual">
            {manualMode ? '✕ Close' : '✏️ Add Manual'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading} id="btn-upload">
            {uploading ? <span className="spinner" /> : '⬆ Upload File'}
          </button>
          <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" hidden onChange={(e) => e.target.files[0] && uploadFile(e.target.files[0])} />
        </div>
      }
    >
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
        
        {/* Left Side: Upload & Manual Entry */}
        <div style={{ width: 340, flexShrink: 0, position: 'sticky', top: 88 }}>
          {!manualMode ? (
            <div
              className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              style={{ padding: '60px 20px', borderRadius: 'var(--radius-lg)' }}
              id="upload-zone"
            >
              <div className="upload-zone-icon" style={{ fontSize: 48, marginBottom: 16 }}>📤</div>
              <div className="upload-zone-text" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                <span style={{ fontWeight: 600, color: 'var(--primary)', display: 'block', fontSize: 15, marginBottom: 4 }}>
                  Drop files here
                </span>
                or click to browse documents
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 12 }}>
                PDF, DOCX, TXT supported <br/> Max 10MB per file
              </div>
            </div>
          ) : (
            <div className="card" style={{ animation: 'bubbleIn 0.3s ease' }}>
              <div className="card-title" style={{ marginBottom: 16, fontSize: 14 }}>✏️ Manual Entry</div>
              <form onSubmit={handleManualSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 11 }}>TITLE</label>
                  <input className="form-input" placeholder="e.g. Admission Dates" value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} required id="field-kb-title" />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 11 }}>CONTENT</label>
                  <textarea className="form-textarea" placeholder="Paste information here..." value={manualContent} onChange={(e) => setManualContent(e.target.value)} rows={8} required id="field-kb-content" />
                </div>
                <button className="btn btn-primary" type="submit" disabled={uploading} style={{ width: '100%' }}>
                  {uploading ? <span className="spinner" /> : '✓ Save Content'}
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => setManualMode(false)} style={{ width: '100%' }}>Cancel</button>
              </form>
            </div>
          )}

          <div className="card" style={{ marginTop: 20, padding: 16, background: 'var(--primary-dim)', border: '1px solid var(--primary-glow)' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span style={{ fontSize: 20 }}>💡</span>
              <div style={{ fontSize: 11.5, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                <strong>Pro-tip:</strong> Use PDF files for brochures and TXT for quick facts. The AI reads them instantly.
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Document List */}
        <div style={{ flex: 1 }}>
          <div className="filters-bar" style={{ marginBottom: 16, padding: '0 4px' }}>
            {['all', 'ready', 'processing', 'failed'].map((s) => (
              <button 
                key={s} 
                className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-ghost'}`} 
                onClick={() => setFilter(s)} 
                id={`filter-kb-${s}`}
                style={{ borderRadius: 20, padding: '4px 12px', fontSize: 11.5 }}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
            <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>
              {filtered.length} items
            </span>
          </div>

          {loading ? (
            <SkeletonList count={5} />
          ) : filtered.length === 0 ? (
            <div className="empty-state" style={{ background: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)', padding: '80px 20px' }}>
              <div className="empty-state-icon" style={{ opacity: 0.2 }}>📚</div>
              <h3 style={{ marginTop: 12 }}>Empty Knowledge Base</h3>
              <p>Upload files or add manual content to train your AI.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filtered.map((doc) => (
                <div className="doc-card" key={doc._id} id={`doc-${doc._id}`} style={{ padding: '14px 18px', border: '1px solid var(--border)' }}>
                  <div className="doc-icon" style={{ fontSize: 24, padding: 10, background: 'var(--bg-elevated)', borderRadius: 10 }}>
                    {FILE_ICONS[doc.fileType] || '📄'}
                  </div>
                  <div className="doc-info" style={{ marginLeft: 6 }}>
                    <div className="doc-title" style={{ fontSize: 13.5, fontWeight: 600 }}>{doc.title}</div>
                    <div className="doc-meta" style={{ fontSize: 11 }}>
                      {doc.chunkCount > 0 && <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{doc.chunkCount} chunks</span>}
                      {doc.chunkCount > 0 && <span style={{ margin: '0 6px' }}>•</span>}
                      {new Date(doc.createdAt).toLocaleDateString()}
                      {doc.errorMessage && (
                        <span style={{ color: 'var(--danger)', marginLeft: 10, fontWeight: 600 }}>
                          ⚠ {doc.errorMessage}
                        </span>
                      )}
                      {doc.errorMessage && String(doc.errorMessage).toLowerCase().includes('chroma') && (
                        <button
                          className="btn btn-sm btn-ghost"
                          type="button"
                          style={{ marginLeft: 8, padding: '2px 8px', fontSize: 11 }}
                          onClick={() => (window.location.href = '/settings')}
                          title="Open Settings to configure ChromaDB"
                        >
                          Fix in Settings
                        </button>
                      )}
                    </div>
                    {doc.contentPreview && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6, fontStyle: 'italic', opacity: 0.8 }}>
                        "{doc.contentPreview.slice(0, 100)}..."
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Badge status={doc.status} />
                    <div className="doc-actions" style={{ borderLeft: '1px solid var(--border)', paddingLeft: 12, marginLeft: 4 }}>
                      {(doc.status === 'failed' || doc.status === 'outdated') && (
                        <button className="btn btn-sm btn-ghost" onClick={() => retryDoc(doc._id)} title="Retry processing" style={{ fontSize: 14 }}>↻</button>
                      )}
                      {doc.status === 'ready' && (
                        <button className="btn btn-sm btn-ghost" onClick={() => flagDoc(doc._id)} title="Flag as outdated" style={{ fontSize: 14 }}>🚩</button>
                      )}
                      <button className="btn btn-sm btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => deleteDoc(doc._id)} title="Delete document">🗑</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
