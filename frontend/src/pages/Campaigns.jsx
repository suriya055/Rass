import { useState, useEffect, useMemo, useRef } from 'react';
import Layout from '../components/layout/Layout';
import { toast } from '../components/ui/Toast';
import Badge from '../components/ui/Badge';
import { SkeletonList, SkeletonStatCards } from '../components/ui/Skeleton';
import api from '../api/axios';

const STATUS_OPTIONS = ['new', 'contacted', 'interested', 'enrolled', 'dropped'];
const SOURCE_OPTIONS = ['whatsapp', 'manual', 'import'];
const LEAD_FIELDS = [
  { key: 'name', label: 'Lead Name' },
  { key: 'phone', label: 'Phone' },
  { key: 'courseInterest', label: 'Course Interest' },
  { key: 'status', label: 'Lead Status' },
  { key: 'source', label: 'Lead Source' },
];

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastLoadedAt, setLastLoadedAt] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [counts, setCounts] = useState({ total: 0, pending: 0, sending: 0, completed: 0 });
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('');

  // Form State
  const [name, setName] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [languageCode, setLanguageCode] = useState('en');
  const [variables, setVariables] = useState([{ index: 1, kind: 'field', value: 'name' }]);
  const [filters, setFilters] = useState({ status: '', course: '', source: '' });
  const [audienceCount, setAudienceCount] = useState(0);
  const [audienceLoading, setAudienceLoading] = useState(false);
  const [details, setDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [previewLead, setPreviewLead] = useState({ name: 'Arun', phone: '+91XXXXXXXXXX', courseInterest: 'B.Tech CSE', status: 'new', source: 'whatsapp' });
  const [testPhone, setTestPhone] = useState('');
  const [testSending, setTestSending] = useState(false);
  const campaignNameRef = useRef(null);

  const templateSuggestions = useMemo(() => {
    const raw = (campaigns || []).map((c) => String(c.templateName || '').trim()).filter(Boolean);
    return Array.from(new Set(raw)).slice(0, 20);
  }, [campaigns]);

  const normalizeVariables = (vars) => (vars || [])
    .map((v) => ({ ...v, index: Number(v.index) }))
    .filter((v) => Number.isFinite(v.index) && v.index >= 1)
    .sort((a, b) => a.index - b.index);

  const reindexVariables = (vars) => (vars || []).map((v, i) => ({ ...v, index: i + 1 }));

  const isValidTemplateName = (v) => /^[a-z0-9_]+$/.test((v || '').trim());
  const isValidLanguageCode = (v) => /^[a-z]{2}([_-][A-Za-z]{2,4})?$/.test((v || '').trim());

  const buildPreviewParams = () => {
    const vars = normalizeVariables(variables);
    return vars.map((v) => {
      if (v.kind === 'text') return String(v.value || '');
      const key = String(v.value || '').replace(/^lead\./i, '');
      return String(previewLead[key] ?? '');
    });
  };

  const resetForm = () => {
    setName('');
    setTemplateName('');
    setLanguageCode('en');
    setVariables([{ index: 1, kind: 'field', value: 'name' }]);
    setFilters({ status: '', course: '', source: '' });
    setPreviewLead({ name: 'Arun', phone: '+91XXXXXXXXXX', courseInterest: 'B.Tech CSE', status: 'new', source: 'whatsapp' });
    setTestPhone('');
  };

  const sendTest = async () => {
    if (!testPhone.trim()) return toast.warning('Enter a test number', 'Example: 919876543210');
    if (!templateName.trim()) return toast.warning('Template name required', 'Enter a Meta-approved template name first.');

    setTestSending(true);
    try {
      const { data } = await api.post('/campaigns/test-send', {
        testPhone: testPhone.trim(),
        templateName: templateName.trim(),
        languageCode: (languageCode || 'en').trim(),
        variables,
        sampleLead: previewLead,
      });
      toast.success('Test sent', data.message || 'Test message sent.');
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      toast.error('Test failed', msg);
    } finally {
      setTestSending(false);
    }
  };

  const validateCampaign = () => {
    if (!name.trim()) return { ok: false, title: 'Campaign name required', message: 'Enter a campaign name to continue.' };
    if (audienceCount === 0) return { ok: false, title: 'Audience is empty', message: 'Select filters that match at least one opted-in lead.' };
    if (!isValidTemplateName(templateName)) {
      return { ok: false, title: 'Invalid template name', message: 'Use only lowercase letters, numbers, and underscores (e.g., admission_reminder).' };
    }
    if (languageCode && !isValidLanguageCode(languageCode)) {
      return { ok: false, title: 'Invalid language code', message: 'Use formats like "en" or "en_US".' };
    }

    const finalVars = normalizeVariables(variables);
    if (finalVars.length === 0) return { ok: true, finalVars: [] };
    if (finalVars.some((v) => !v.kind || (v.kind !== 'field' && v.kind !== 'text'))) {
      return { ok: false, title: 'Variables invalid', message: 'Each variable must be Field or Text.' };
    }
    if (finalVars.some((v) => v.kind === 'field' && !v.value)) {
      return { ok: false, title: 'Variables incomplete', message: 'Select a lead field for every Field variable row.' };
    }
    if (finalVars.some((v) => v.kind === 'text' && String(v.value || '').trim().length === 0)) {
      return { ok: false, title: 'Variables incomplete', message: 'Enter text for every Text variable row.' };
    }
    return { ok: true, finalVars };
  };

  const load = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/campaigns');
      setCampaigns(data.data || []);
      setLastLoadedAt(new Date());
      
      // Calculate summary stats
      const stats = (data.data || []).reduce((acc, c) => {
        acc.total++;
        acc[c.status] = (acc[c.status] || 0) + 1;
        return acc;
      }, { total: 0, pending: 0, sending: 0, completed: 0, failed: 0 });
      setCounts(stats);
    } catch {
      toast.error('Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!showCreate) return;
    const t = setTimeout(() => campaignNameRef.current?.focus?.(), 50);
    return () => clearTimeout(t);
  }, [showCreate]);

  // Auto-refresh while campaigns are sending/pending
  useEffect(() => {
    const hasActive = campaigns.some((c) => c.status === 'sending' || c.status === 'pending');
    if (!hasActive) return;
    const t = setInterval(() => load(), 5000);
    return () => clearInterval(t);
  }, [campaigns]);

  // Live audience counter
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.course) params.set('course', filters.course);
    if (filters.source) params.set('source', filters.source);
    
    // Quick API call to get target count
    const timer = setTimeout(() => {
      setAudienceLoading(true);
      api.get(`/campaigns/audience/count?${params}`)
        .then(({ data }) => setAudienceCount(data.data.count || 0))
        .catch(() => setAudienceCount(0))
        .finally(() => setAudienceLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [filters]);

  const clearFilters = () => setFilters({ status: '', course: '', source: '' });

  const downloadCsv = (filename, csvText) => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportDetailsCsv = () => {
    if (!details) return;
    const rows = Array.isArray(details.results) ? details.results : [];
    const header = ['phone', 'status', 'error', 'sentAt'].join(',');
    const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const body = rows
      .slice()
      .reverse()
      .map((r) => [r.phone, r.status, r.error || '', r.sentAt || ''].map(esc).join(','))
      .join('\n');
    const safeName = String(details.name || 'campaign').replaceAll(/[^\w\-]+/g, '_').slice(0, 60);
    downloadCsv(`${safeName}_results.csv`, `${header}\n${body}\n`);
    toast.success('Downloaded', 'Campaign results CSV saved.');
  };

  const openConfirm = (e) => {
    e?.preventDefault?.();
    const v = validateCampaign();
    if (!v.ok) return toast.warning(v.title, v.message);
    setConfirmOpen(true);
  };

  const submitCampaign = async () => {
    const v = validateCampaign();
    if (!v.ok) return toast.warning(v.title, v.message);

    setSubmitting(true);
    try {
      await api.post('/campaigns', {
        name,
        templateName,
        languageCode: languageCode || 'en',
        variables: v.finalVars,
        audience: filters
      });
      toast.success('Campaign Started', `Broadcasting to ${audienceCount} recipients.`);
      setConfirmOpen(false);
      setShowCreate(false);
      resetForm();
      load();
    } catch (err) {
      toast.error('Failed to start campaign', err.response?.data?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openDetails = async (id) => {
    setLoadingDetails(true);
    try {
      const { data } = await api.get(`/campaigns/${id}`);
      setDetails(data.data.campaign);
    } catch (err) {
      toast.error('Failed to load details', err.response?.data?.message || err.message);
    } finally {
      setLoadingDetails(false);
    }
  };

  return (
    <Layout 
      title="WhatsApp Campaigns" 
      subtitle="Broadcast bulk messages to your leads and students"
      actions={
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)} id="btn-new-campaign">
          📢 New Campaign
        </button>
      }
    >

      {/* Info banner */}
      <div className="card" style={{ marginBottom: 18, background: 'var(--bg-surface)' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <div style={{ fontSize: 18, paddingTop: 2 }}>✅</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>Template campaigns (recommended)</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.5 }}>
              Campaigns send <strong>Meta-approved WhatsApp templates</strong> to recipients who are <strong>Opted-in</strong> and not blocked. Users can opt out anytime by sending <code>STOP</code>.
              <span style={{ display: 'block', marginTop: 6 }}>
                Tip: adjust sending speed in <strong>Settings → Campaigns</strong>.
              </span>
            </div>
          </div>
        </div>
      </div>
      
      {loading && !campaigns.length ? (
        <>
          <SkeletonStatCards count={4} />
          <SkeletonList count={3} />
        </>
      ) : (
        <>
          {/* Summary Panels */}
          <div className="grid grid-4" style={{ marginBottom: 24 }}>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'var(--primary-dim)', color: 'var(--primary)' }}>📊</div>
              <div className="stat-info">
                <div className="stat-value">{counts.total}</div>
                <div className="stat-label">Total Campaigns</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'rgba(52, 211, 153, 0.1)', color: '#34d399' }}>✅</div>
              <div className="stat-info">
                <div className="stat-value">{counts.completed}</div>
                <div className="stat-label">Completed</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'var(--warning-dim)', color: 'var(--warning)' }}>📡</div>
              <div className="stat-info">
                <div className="stat-value">{counts.sending || 0}</div>
                <div className="stat-label">Sending Now</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>⏳</div>
              <div className="stat-info">
                <div className="stat-value">{counts.pending || 0}</div>
                <div className="stat-label">Scheduled</div>
              </div>
            </div>
          </div>

          {/* Campaigns History */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="card-header" style={{ padding: '16px 20px' }}>
              <div>
                <div className="card-title">Broadcast History</div>
                <div style={{ marginTop: 2, fontSize: 11, color: 'var(--text-muted)' }}>
                  {lastLoadedAt ? `Updated ${lastLoadedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '—'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <input
                  className="form-input"
                  style={{ maxWidth: 220, fontSize: 12 }}
                  placeholder="Search campaigns..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                />
                <select
                  className="form-select"
                  style={{ maxWidth: 160, fontSize: 12 }}
                  value={historyStatus}
                  onChange={(e) => setHistoryStatus(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {['pending', 'sending', 'completed', 'failed', 'canceled'].map((s) => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
                <button className="btn btn-ghost btn-sm" onClick={() => load()} title="Refresh">↻</button>
              </div>
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 20 }}>Name</th>
                    <th>Status</th>
                    <th>Delivery</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: '80px 0' }}>
                        <div className="empty-state">
                          <div className="empty-state-icon" style={{ opacity: 0.2 }}>📢</div>
                          <h3>No campaigns yet</h3>
                          <p>Start your first broadcast to reach your audience.</p>
                        </div>
                      </td>
                    </tr>
                  ) : campaigns
                    .filter((c) => {
                      const q = historySearch.trim().toLowerCase();
                      if (!q) return true;
                      return String(c.name || '').toLowerCase().includes(q) || String(c.templateName || '').toLowerCase().includes(q);
                    })
                    .filter((c) => (historyStatus ? c.status === historyStatus : true))
                    .map(c => {
                    const successRate = c.totalRecipients ? Math.round((c.successCount / c.totalRecipients) * 100) : 0;
                    return (
                      <tr key={c._id}>
                        <td style={{ paddingLeft: 20 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.templateName ? `Template: ${c.templateName} (${c.languageCode || 'en'})` : (c.messageTemplate || '')}
                          </div>
                          {c.errorMessage && c.status === 'failed' && (
                            <div style={{ fontSize: 11, color: 'var(--danger)', marginTop: 6, fontWeight: 600 }}>
                              ⚠ {c.errorMessage}
                            </div>
                          )}
                        </td>
                        <td><Badge status={c.status} /></td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                              <span style={{ fontWeight: 600 }}>{successRate}% Sent</span>
                              <span style={{ color: 'var(--text-muted)' }}>{c.successCount}/{c.totalRecipients}</span>
                            </div>
                            <div className="progress-bar-outer" style={{ width: 140 }}>
                              <div className="progress-bar-inner" style={{ width: `${successRate}%` }} />
                            </div>
                          </div>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {new Date(c.createdAt).toLocaleDateString()} at {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td>
                           <button className="btn btn-ghost btn-sm" title="View Details" onClick={() => openDetails(c._id)}>👁️</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {details && (
            <div>
              <div className="drawer-overlay" onClick={() => setDetails(null)} />
              <div className="drawer" style={{ maxWidth: 760 }}>
                <div className="drawer-header">
                  <div className="drawer-title">📢 {details.name}</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => exportDetailsCsv()} title="Download results CSV">
                      ⬇ CSV
                    </button>
                    <button className="drawer-close" onClick={() => setDetails(null)}>✕</button>
                  </div>
                </div>
                <div className="drawer-body">
                  {loadingDetails ? (
                    <div style={{ color: 'var(--text-muted)' }}>Loading...</div>
                  ) : (
                    <>
                      <div className="card" style={{ padding: 14 }}>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                          <Badge status={details.status} />
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {details.templateName ? `Template: ${details.templateName} (${details.languageCode || 'en'})` : 'Campaign'}
                          </span>
                          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
                            {details.successCount}/{details.totalRecipients} sent • {details.failCount} failed
                          </span>
                        </div>
                        {details.errorMessage && (
                          <div style={{ marginTop: 10, fontSize: 12, color: 'var(--danger)' }}>⚠ {details.errorMessage}</div>
                        )}
                      </div>

                      <div className="card" style={{ marginTop: 12, padding: 0, overflow: 'hidden' }}>
                        <div className="card-header" style={{ padding: '14px 16px' }}>
                          <div className="card-title">Delivery Results</div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => openDetails(details._id)} title="Refresh results">↻ Refresh</button>
                          </div>
                        </div>
                        <div className="table-wrapper">
                          <table>
                            <thead>
                              <tr>
                                <th style={{ paddingLeft: 16 }}>Phone</th>
                                <th>Status</th>
                                <th>Error</th>
                                <th>Time</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(details.results || []).length === 0 ? (
                                <tr><td colSpan={4} style={{ padding: 16, color: 'var(--text-muted)' }}>No results yet.</td></tr>
                              ) : (details.results || []).slice().reverse().map((r, idx) => (
                                <tr key={idx}>
                                  <td style={{ paddingLeft: 16, fontFamily: 'monospace', fontSize: 12 }}>{r.phone}</td>
                                  <td><Badge custom={r.status === 'sent' ? { class: 'badge-success', label: 'Sent' } : { class: 'badge-danger', label: 'Failed' }} /></td>
                                  <td style={{ fontSize: 12, color: r.status === 'failed' ? 'var(--danger)' : 'var(--text-muted)' }}>{r.error || '—'}</td>
                                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.sentAt ? new Date(r.sentAt).toLocaleString() : '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Campaign Drawer */}
      {showCreate && (
        <div>
          <div
            className="drawer-overlay"
            onClick={() => {
              if (submitting) return;
              setConfirmOpen(false);
              setShowCreate(false);
            }}
          />
          <div className="drawer" style={{ width: 'min(920px, 92vw)' }}>
            <div className="drawer-header">
              <div>
                <div className="drawer-title">📢 Create WhatsApp Campaign</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  Template-only • Consent-only • Review before launching
                </div>
                {(() => {
                  const templateOk = isValidTemplateName(templateName) && (!languageCode || isValidLanguageCode(languageCode));
                  const varsOk = (() => {
                    const v = validateCampaign();
                    return v.ok || v.title !== 'Variables invalid' && v.title !== 'Variables incomplete';
                  })();
                  const audienceOk = audienceCount > 0 && !audienceLoading;
                  const steps = [
                    { label: 'Template', ok: !!templateName.trim() && templateOk },
                    { label: 'Variables', ok: variables.length > 0 && varsOk },
                    { label: 'Audience', ok: audienceOk },
                    { label: 'Launch', ok: false },
                  ];
                  return (
                    <div style={{ marginTop: 10, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {steps.map((s) => (
                        <span
                          key={s.label}
                          style={{
                            fontSize: 11,
                            padding: '4px 10px',
                            borderRadius: 999,
                            border: `1px solid ${s.ok ? 'rgba(34,197,94,0.45)' : 'var(--border)'}`,
                            background: s.ok ? 'rgba(34,197,94,0.12)' : 'var(--bg-elevated)',
                            color: s.ok ? '#22c55e' : 'var(--text-muted)',
                            fontWeight: 700,
                            letterSpacing: '0.02em',
                          }}
                        >
                          {s.ok ? '✓ ' : ''}{s.label}
                        </span>
                      ))}
                    </div>
                  );
                })()}
              </div>
              <button
                className="drawer-close"
                onClick={() => {
                  if (submitting) return;
                  setConfirmOpen(false);
                  setShowCreate(false);
                }}
                title="Close"
              >
                ✕
              </button>
            </div>

            <div className="drawer-body">
              <form id="campaign-create-form" onSubmit={openConfirm}>
                <div className="grid grid-2" style={{ gap: 18 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="form-group">
                      <label className="form-label">CAMPAIGN NAME</label>
                      <input
                        ref={campaignNameRef}
                        className="form-input"
                        placeholder="e.g. Admission Reminder - July"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">WHATSAPP TEMPLATE</label>
                      <div className="grid grid-2" style={{ gap: 10 }}>
                        <input
                          className="form-input"
                          placeholder="Template name (approved)"
                          value={templateName}
                          onChange={e => setTemplateName(e.target.value)}
                          list="template-suggestions"
                          required
                        />
                        <datalist id="template-suggestions">
                          {templateSuggestions.map((t) => <option key={t} value={t} />)}
                          {['admission_reminder','fee_due_notice','open_day_invite'].map((t) => <option key={`ex_${t}`} value={t} />)}
                        </datalist>
                        <input
                          className="form-input"
                          placeholder="Language code (en / en_US)"
                          value={languageCode}
                          onChange={e => setLanguageCode(e.target.value)}
                        />
                      </div>
                      {templateName && !isValidTemplateName(templateName) && (
                        <div className="alert alert-warning" style={{ marginTop: 10 }}>
                          Template name should be lowercase with underscores only (example: <code>admission_reminder</code>).
                        </div>
                      )}
                      {languageCode && !isValidLanguageCode(languageCode) && (
                        <div className="alert alert-warning" style={{ marginTop: 10 }}>
                          Language code format should be like <code>en</code> or <code>en_US</code>.
                        </div>
                      )}
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.4 }}>
                        Use Meta-approved template name exactly (lowercase + underscores). Example: <code>admission_reminder</code>.
                      </div>
                      {!!templateSuggestions.length && (
                        <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', marginRight: 6 }}>Recent:</span>
                          {templateSuggestions.slice(0, 6).map((t) => (
                            <button
                              key={`chip_${t}`}
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setTemplateName(t)}
                              style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11 }}
                              title="Use this template"
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="card" style={{ background: 'var(--bg-base)', border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>🔧 TEMPLATE VARIABLES (BODY)</div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Placeholders</span>
                            <input
                              className="form-input"
                              type="number"
                              min={1}
                              value={variables.length}
                              onChange={(e) => {
                                const n = Math.max(1, Number(e.target.value) || 1);
                                const current = reindexVariables([...variables]);
                                if (n === current.length) return;
                                if (n < current.length) return setVariables(current.slice(0, n));
                                const next = [...current];
                                while (next.length < n) next.push({ index: next.length + 1, kind: 'field', value: 'name' });
                                setVariables(reindexVariables(next));
                              }}
                              style={{ width: 84, padding: '6px 10px', fontSize: 12 }}
                              title="How many {{1}}, {{2}} placeholders are in your template body"
                            />
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setVariables(reindexVariables([...variables, { index: variables.length + 1, kind: 'field', value: 'name' }]))}
                            title="Add another placeholder mapping"
                          >
                            ➕ Add
                          </button>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {variables.map((v, idx) => (
                          <div key={idx} className="campaign-vars-row">
                            <div className="campaign-vars-badge campaign-vars-index" title={`Template placeholder {{${idx + 1}}}`}>
                              {`{{${idx + 1}}}`}
                            </div>
                            <select
                              className="form-select campaign-vars-kind"
                              value={v.kind}
                              onChange={(e) => {
                                const next = reindexVariables([...variables]);
                                next[idx] = { ...next[idx], kind: e.target.value };
                                setVariables(next);
                              }}
                              title="Variable type"
                            >
                              <option value="field">Field</option>
                              <option value="text">Text</option>
                            </select>
                            {v.kind === 'text' ? (
                              <input
                                className="form-input campaign-vars-value"
                                value={v.value || ''}
                                onChange={(e) => {
                                  const next = reindexVariables([...variables]);
                                  next[idx] = { ...next[idx], value: e.target.value };
                                  setVariables(next);
                                }}
                                placeholder="Custom text"
                              />
                            ) : (
                              <select
                                className="form-select campaign-vars-value"
                                value={v.value || 'name'}
                                onChange={(e) => {
                                  const next = reindexVariables([...variables]);
                                  next[idx] = { ...next[idx], value: e.target.value };
                                  setVariables(next);
                                }}
                              >
                                {LEAD_FIELDS.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
                              </select>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm campaign-vars-remove"
                              title="Remove"
                              onClick={() => setVariables(reindexVariables(variables.filter((_, i) => i !== idx)))}
                              disabled={variables.length <= 1}
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', marginRight: 6 }}>Quick map:</span>
                        {LEAD_FIELDS.filter((f) => ['name', 'courseInterest', 'phone'].includes(f.key)).map((f) => (
                          <button
                            key={`map_${f.key}`}
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setVariables(reindexVariables(variables.map((v) => (v.kind === 'field' ? { ...v, value: f.key } : v))))}
                            style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11 }}
                            title={`Map all Field placeholders to ${f.label}`}
                          >
                            {f.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setVariables(reindexVariables(variables.map((v) => ({ ...v, kind: 'field', value: v.value || 'name' }))))}
                          style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11 }}
                          title="Set all placeholders to Field mappings"
                        >
                          Field
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setVariables(reindexVariables(variables.map((v) => ({ ...v, kind: 'text', value: v.kind === 'text' ? v.value : '' }))))}
                          style={{ borderRadius: 999, padding: '4px 10px', fontSize: 11 }}
                          title="Set all placeholders to Text values"
                        >
                          Text
                        </button>
                      </div>

                      <div style={{ marginTop: 12, fontSize: 11, color: 'var(--text-muted)' }}>
                        Preview params (sample lead): <code>[{buildPreviewParams().join(', ')}]</code>
                      </div>
                      <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <input className="form-input" value={previewLead.name} onChange={(e) => setPreviewLead((p) => ({ ...p, name: e.target.value }))} placeholder="Preview name" />
                        <input className="form-input" value={previewLead.courseInterest} onChange={(e) => setPreviewLead((p) => ({ ...p, courseInterest: e.target.value }))} placeholder="Preview course" />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="card" style={{ background: 'var(--bg-base)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 12, color: 'var(--text-secondary)' }}>🎯 TARGET AUDIENCE</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -6, marginBottom: 12, lineHeight: 1.4 }}>
                        Only <strong>opted-in</strong> and <strong>not blocked</strong> recipients are counted and messaged.
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 10 }}>FILTER BY STATUS</label>
                          <select className="form-select" value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
                            <option value="">All Leads</option>
                            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 10 }}>FILTER BY COURSE</label>
                          <input className="form-input" placeholder="e.g. B.Tech" value={filters.course} onChange={e => setFilters({ ...filters, course: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: 10 }}>FILTER BY SOURCE</label>
                          <select className="form-select" value={filters.source} onChange={e => setFilters({ ...filters, source: e.target.value })}>
                            <option value="">All Sources</option>
                            {SOURCE_OPTIONS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                          </select>
                        </div>
                        <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
                          <button className="btn btn-ghost btn-sm" type="button" onClick={() => clearFilters()} disabled={audienceLoading}>
                            Clear filters
                          </button>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {audienceLoading ? 'Counting…' : ' '}
                          </div>
                        </div>
                      </div>

                      <div style={{ marginTop: 20, padding: 14, background: 'var(--primary-dim)', borderRadius: 10, border: '1px solid var(--primary-glow)', textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>ELIGIBLE RECIPIENTS</div>
                        <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--primary)' }}>
                          {audienceLoading ? <span className="spinner" style={{ width: 18, height: 18, display: 'inline-block', verticalAlign: 'middle' }} /> : audienceCount}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                          Users can opt out anytime by sending <code>STOP</code>.
                        </div>
                      </div>
                    </div>

                    <div className="card" style={{ background: 'var(--bg-base)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, color: 'var(--text-secondary)' }}>🧾 QUICK REVIEW</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                        <div><strong style={{ color: 'var(--text-secondary)' }}>Template:</strong> <code>{templateName || '—'}</code> <span style={{ opacity: 0.7 }}>({languageCode || 'en'})</span></div>
                        <div style={{ marginTop: 6 }}><strong style={{ color: 'var(--text-secondary)' }}>Variables:</strong> <code>[{buildPreviewParams().join(', ')}]</code></div>
                        <div style={{ marginTop: 6 }}><strong style={{ color: 'var(--text-secondary)' }}>Audience:</strong> {audienceCount} opted-in recipients</div>
                      </div>
                    </div>

                    <div className="card" style={{ background: 'var(--bg-base)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, color: 'var(--text-secondary)' }}>🧪 TEST SEND</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                        Send this template to one number before launching (recommended).
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                        <input
                          className="form-input"
                          placeholder="Test number (digits only, e.g. 919876543210)"
                          value={testPhone}
                          onChange={(e) => setTestPhone(e.target.value)}
                        />
                        <button className="btn btn-ghost" type="button" onClick={sendTest} disabled={testSending}>
                          {testSending ? <><span className="spinner" style={{ width: 12, height: 12 }} /> Sending</> : 'Send'}
                        </button>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
                        Note: broadcasts outside the 24-hour window require an approved Meta template.
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            <div className="drawer-footer">
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => resetForm()}
                disabled={submitting}
                title="Reset form"
              >
                Reset
              </button>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => {
                  if (submitting) return;
                  setConfirmOpen(false);
                  setShowCreate(false);
                }}
              >
                Close
              </button>
              <button
                className="btn btn-primary"
                type="submit"
                form="campaign-create-form"
                disabled={submitting || audienceLoading || !name.trim() || !templateName.trim() || audienceCount === 0}
                title={audienceCount === 0 ? 'No opted-in recipients found for current filters' : 'Review and launch'}
              >
                {audienceCount > 0 && !audienceLoading ? `Review & Launch (${audienceCount})` : 'Review & Launch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Launch Modal */}
      {confirmOpen && (
        <div>
          <div className="modal-overlay" onClick={() => (submitting ? null : setConfirmOpen(false))} />
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <div className="modal-title">Confirm campaign launch</div>
                <div className="modal-subtitle">This will send a WhatsApp template message to eligible opted-in recipients.</div>
              </div>
              <button className="drawer-close" onClick={() => (submitting ? null : setConfirmOpen(false))} title="Close">✕</button>
            </div>
            <div className="modal-body">
              <div className="card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Badge custom={{ class: 'badge-info', label: 'Template-only' }} />
                  <Badge custom={{ class: 'badge-success', label: 'Consent-only' }} />
                  <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
                    {audienceCount} recipients
                  </span>
                </div>
                <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  <div><strong style={{ color: 'var(--text-secondary)' }}>Name:</strong> {name || '—'}</div>
                  <div><strong style={{ color: 'var(--text-secondary)' }}>Template:</strong> <code>{templateName || '—'}</code> <span style={{ opacity: 0.7 }}>({languageCode || 'en'})</span></div>
                  <div><strong style={{ color: 'var(--text-secondary)' }}>Preview params:</strong> <code>[{buildPreviewParams().join(', ')}]</code></div>
                  <div style={{ marginTop: 10, fontSize: 11 }}>
                    Users can opt out anytime by sending <code>STOP</code>. Opted-out users won’t receive campaigns.
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" type="button" onClick={() => setConfirmOpen(false)} disabled={submitting}>
                Back
              </button>
              <button className="btn btn-primary" type="button" onClick={() => submitCampaign()} disabled={submitting}>
                {submitting ? 'Launching...' : `Send to ${audienceCount}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
